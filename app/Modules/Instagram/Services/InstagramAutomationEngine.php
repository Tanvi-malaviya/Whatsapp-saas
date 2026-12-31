<?php

namespace App\Modules\Instagram\Services;

use App\Modules\Crm\Models\Contact;
use App\Modules\Foundation\Models\AuditLog;
use App\Modules\Instagram\Models\InstagramAccount;
use App\Modules\Instagram\Models\InstagramAutomation;
use App\Modules\Instagram\Models\InstagramProcessedComment;
use App\Modules\Messaging\Models\Conversation;
use App\Modules\Messaging\Models\Message;
use App\Services\AiAgentService;
use Illuminate\Support\Facades\Log;

class InstagramAutomationEngine
{
    public function __construct(
        protected InstagramApiService $apiService
    ) {}

    /**
     * Handle incoming Direct Message webhook event
     */
    public function handleIncomingMessage(InstagramAccount $account, array $messageData, array $senderData): void
    {
        $senderIgsid = (string) ($senderData['id'] ?? '');
        $messageText = trim((string) ($messageData['text'] ?? ''));
        $metaMessageId = (string) ($messageData['mid'] ?? '');

        if (! $senderIgsid || $account->status === 'paused') {
            return;
        }

        $org = $account->organization;

        // 1. Find or create unified Contact & Conversation in shared inbox
        $contactIdentifier = "ig_{$senderIgsid}";

        $contact = Contact::withoutGlobalScopes()->firstOrCreate(
            [
                'organization_id' => $org->id,
                'contact_phone' => $contactIdentifier,
            ],
            [
                'contact_name' => "Instagram User {$senderIgsid}",
                'lead_source' => 'Instagram DM',
                'is_opted_in' => true,
                'last_message_at' => now(),
            ]
        );

        $conversation = Conversation::withoutGlobalScopes()->firstOrCreate(
            [
                'organization_id' => $org->id,
                'contact_phone' => $contactIdentifier,
            ],
            [
                'contact_name' => $contact->contact_name,
                'channel_type' => 'instagram',
                'ig_account_id' => $account->id,
                'status' => 'open',
                'window_expires_at' => now()->addHours(24),
                'last_message_at' => now(),
                'unread_count' => 1,
            ]
        );

        // Always update 24h window expiration upon incoming user message
        $conversation->update([
            'window_expires_at' => now()->addHours(24),
            'last_message_at' => now(),
            'unread_count' => ($conversation->unread_count ?? 0) + 1,
        ]);

        // 2. Store incoming message (deduplicate by meta_message_id)
        if ($metaMessageId) {
            $alreadyExists = Message::withoutGlobalScopes()
                ->where('organization_id', $org->id)
                ->where('wamid', $metaMessageId)
                ->exists();

            if ($alreadyExists) {
                return;
            }
        }

        Message::create([
            'conversation_id' => $conversation->id,
            'organization_id' => $org->id,
            'channel_type' => 'instagram',
            'direction' => 'inbound',
            'sender_type' => 'contact',
            'sender_id' => $senderIgsid,
            'wamid' => $metaMessageId,
            'type' => 'text',
            'content' => $messageText,
            'status' => 'delivered',
        ]);

        // 3. MANDATORY HUMAN HANDOFF CHECK (Section 5 & 6)
        // If human is assigned or conversation is currently paused for human agent, DO NOT reply with bot
        if ($conversation->status === 'human') {
            Log::info("Instagram bot skipped: human handoff is active for conversation {$conversation->id}");
            return;
        }

        $lowerText = strtolower($messageText);
        $humanKeywords = ['human', 'agent', 'support', 'talk to person', 'representative', 'operator', 'call me'];
        foreach ($humanKeywords as $hk) {
            if (str_contains($lowerText, $hk)) {
                $conversation->update(['status' => 'human']);

                $handoffText = "You're now connected with our human support team. An agent will reply shortly!";
                $this->sendReplyAndRecord($account, $conversation, $senderIgsid, $handoffText);

                AuditLog::record('instagram.human_handoff', null, [
                    'organization_id' => $org->id,
                    'conversation_id' => $conversation->id,
                    'sender_igsid' => $senderIgsid,
                ]);

                return;
            }
        }

        // 4. Check DM Keyword Automations
        $automations = InstagramAutomation::withoutGlobalScopes()
            ->where('organization_id', $org->id)
            ->where('is_active', true)
            ->whereIn('trigger_type', ['dm_keyword', 'all_dm'])
            ->where(function ($q) use ($account) {
                $q->whereNull('ig_account_id')->orWhere('ig_account_id', $account->id);
            })
            ->get();

        foreach ($automations as $automation) {
            if ($automation->matchesText($messageText)) {
                $replyText = $automation->private_reply_text;
                $this->sendReplyAndRecord($account, $conversation, $senderIgsid, $replyText, $automation->quick_replies);
                return;
            }
        }

        // 5. AI Fallback (if enabled on any automation or platform)
        $aiEnabled = $automations->contains('ai_fallback_enabled', true);
        if ($aiEnabled && class_exists(AiAgentService::class)) {
            try {
                $aiService = app(AiAgentService::class);
                $aiResponse = $aiService->generateReply($org, $messageText, $conversation);
                if (! empty($aiResponse)) {
                    $this->sendReplyAndRecord($account, $conversation, $senderIgsid, $aiResponse);
                    return;
                }
            } catch (\Throwable $e) {
                Log::warning('Instagram AI fallback failed: ' . $e->getMessage());
            }
        }
    }

    /**
     * Handle incoming Comment webhook event (Comment-to-DM)
     */
    public function handleIncomingComment(InstagramAccount $account, array $commentData): void
    {
        $commentId = (string) ($commentData['id'] ?? '');
        $commentText = trim((string) ($commentData['text'] ?? ''));
        $fromId = (string) ($commentData['from']['id'] ?? '');
        $mediaId = (string) ($commentData['media']['id'] ?? '');

        if (! $commentId || $account->status === 'paused') {
            return;
        }

        // Ignore account's own comments
        if ($fromId === (string) $account->ig_user_id) {
            return;
        }

        $org = $account->organization;

        // Check if comment was already processed (prevent duplicate / retry-spam)
        $alreadyProcessed = InstagramProcessedComment::withoutGlobalScopes()
            ->where('organization_id', $org->id)
            ->where('comment_id', $commentId)
            ->exists();

        if ($alreadyProcessed) {
            return;
        }

        // Find matching Comment-to-DM automation
        $automations = InstagramAutomation::withoutGlobalScopes()
            ->where('organization_id', $org->id)
            ->where('is_active', true)
            ->whereIn('trigger_type', ['comment_to_dm', 'all_comments'])
            ->where(function ($q) use ($account) {
                $q->whereNull('ig_account_id')->orWhere('ig_account_id', $account->id);
            })
            ->where(function ($q) use ($mediaId) {
                $q->whereNull('post_id')->orWhere('post_id', $mediaId);
            })
            ->get();

        foreach ($automations as $automation) {
            if ($automation->matchesText($commentText)) {
                // 1. Send private DM using comment_id
                $dmResult = $this->apiService->sendDirectMessage(
                    account: $account,
                    recipientIgsid: null,
                    message: $automation->private_reply_text,
                    tag: null,
                    commentId: $commentId
                );

                // 2. Send public reply on the post/reel if configured
                if (! empty($automation->public_reply_text)) {
                    $this->apiService->sendCommentReply(
                        account: $account,
                        commentId: $commentId,
                        text: $automation->public_reply_text
                    );
                }

                // 3. Mark comment as processed
                InstagramProcessedComment::create([
                    'organization_id' => $org->id,
                    'ig_account_id' => $account->id,
                    'comment_id' => $commentId,
                    'user_id' => $fromId,
                    'post_id' => $mediaId,
                    'comment_text' => $commentText,
                    'processed_at' => now(),
                ]);

                // Create conversation/message entry in inbox if DM succeeded
                if ($dmResult['success']) {
                    $contactIdentifier = "ig_{$fromId}";
                    $contact = Contact::withoutGlobalScopes()->firstOrCreate(
                        ['organization_id' => $org->id, 'contact_phone' => $contactIdentifier],
                        ['contact_name' => "IG Commenter {$fromId}", 'lead_source' => 'Instagram Comment-to-DM', 'is_opted_in' => true]
                    );

                    $conversation = Conversation::withoutGlobalScopes()->firstOrCreate(
                        ['organization_id' => $org->id, 'contact_phone' => $contactIdentifier],
                        ['contact_name' => $contact->contact_name, 'channel_type' => 'instagram', 'ig_account_id' => $account->id, 'status' => 'open']
                    );

                    Message::create([
                        'conversation_id' => $conversation->id,
                        'organization_id' => $org->id,
                        'channel_type' => 'instagram',
                        'direction' => 'outbound',
                        'sender_type' => 'bot',
                        'type' => 'text',
                        'content' => $automation->private_reply_text,
                        'status' => 'delivered',
                    ]);
                }

                return;
            }
        }
    }

    /**
     * Send outbound DM reply and record in conversation
     */
    protected function sendReplyAndRecord(
        InstagramAccount $account,
        Conversation $conversation,
        string $recipientIgsid,
        string $text,
        ?array $quickReplies = null
    ): void {
        $messagePayload = ['text' => $text];

        if (! empty($quickReplies)) {
            $buttons = [];
            foreach (array_slice($quickReplies, 0, 3) as $btn) {
                $title = is_array($btn) ? ($btn['title'] ?? 'Option') : (string) $btn;
                $buttons[] = [
                    'content_type' => 'text',
                    'title' => substr($title, 0, 20),
                    'payload' => substr($title, 0, 20),
                ];
            }
            if (! empty($buttons)) {
                $messagePayload['quick_replies'] = $buttons;
            }
        }

        $result = $this->apiService->sendDirectMessage(
            account: $account,
            recipientIgsid: $recipientIgsid,
            message: $messagePayload
        );

        // Fallback: if quick_replies caused Meta API to reject, retry with plain text
        if (! $result['success'] && isset($messagePayload['quick_replies'])) {
            $result = $this->apiService->sendDirectMessage(
                account: $account,
                recipientIgsid: $recipientIgsid,
                message: ['text' => $text]
            );
        }

        if ($result['success']) {
            Message::create([
                'conversation_id' => $conversation->id,
                'organization_id' => $account->organization_id,
                'channel_type' => 'instagram',
                'direction' => 'outbound',
                'sender_type' => 'bot',
                'type' => 'text',
                'content' => $text,
                'status' => 'delivered',
            ]);
        }
    }
}
