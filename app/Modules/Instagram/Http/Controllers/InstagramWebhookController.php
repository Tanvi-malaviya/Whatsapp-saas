<?php

namespace App\Modules\Instagram\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Modules\Instagram\Models\InstagramAccount;
use App\Modules\Instagram\Services\InstagramApiService;
use App\Modules\Instagram\Services\InstagramAutomationEngine;
use App\Modules\Messaging\Models\WebhookInbox;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class InstagramWebhookController extends Controller
{
    public function __construct(
        protected InstagramAutomationEngine $engine
    ) {}

    /**
     * Webhook verification handshake for Meta Instagram Graph API
     */
    public function verify(Request $request): Response
    {
        $mode = $request->query('hub_mode');
        $token = $request->query('hub_verify_token');
        $challenge = $request->query('hub_challenge');

        $expectedToken = PlatformSetting::read('instagram_verify_token')
            ?: config('services.instagram.verify_token', 'sathwara_ig_verify_token');

        if ($mode === 'subscribe' && $token === $expectedToken) {
            Log::info('Instagram webhook verified successfully.');
            return response((string) $challenge, 200)->header('Content-Type', 'text/plain');
        }

        Log::warning('Instagram webhook verification failed.', [
            'received_token' => $token,
            'expected_token' => $expectedToken,
        ]);

        abort(403, 'Invalid Instagram webhook verify token.');
    }

    /**
     * Webhook event receiver for Instagram DMs and Comments
     */
    public function receive(Request $request): Response
    {
        $signature = (string) $request->header('X-Hub-Signature-256');
        $appSecret = InstagramApiService::appSecret();

        // 1. Verify signature with app secret using constant-time comparison
        if ($appSecret && $signature) {
            $expectedSignature = 'sha256=' . hash_hmac('sha256', $request->getContent(), $appSecret);
            if (! hash_equals($expectedSignature, $signature)) {
                Log::warning('Instagram webhook signature mismatch.', [
                    'received' => $signature,
                    'expected' => $expectedSignature,
                ]);
                abort(403, 'Invalid Instagram signature.');
            }
        }

        $payload = $request->all();
        $entries = $payload['entry'] ?? [];

        // Log raw webhook to System Logs (WebhookInbox) for visibility & debugging
        try {
            $firstEntryId = (string) ($entries[0]['id'] ?? '');
            $matchedAccount = $firstEntryId
                ? InstagramAccount::withoutGlobalScopes()->where('ig_user_id', $firstEntryId)->first()
                : null;
            WebhookInbox::create([
                'organization_id' => $matchedAccount?->organization_id,
                'provider' => 'meta_instagram',
                'event_id' => 'ig_evt_' . uniqid(),
                'payload' => $payload,
                'status' => 'received',
            ]);
        } catch (\Throwable $e) {
            Log::warning('Failed to log Instagram webhook to WebhookInbox: ' . $e->getMessage());
        }

        // Golden rule: process fast and respond 200
        foreach ($entries as $entry) {
            $igUserId = (string) ($entry['id'] ?? '');
            $recipientId = (string) ($entry['messaging'][0]['recipient']['id'] ?? '');

            // Find connected account by entry.id or messaging.recipient.id
            $account = InstagramAccount::withoutGlobalScopes()
                ->where(function ($q) use ($igUserId, $recipientId) {
                    if ($igUserId) {
                        $q->where('ig_user_id', $igUserId);
                    }
                    if ($recipientId) {
                        $q->orWhere('ig_user_id', $recipientId);
                    }
                })
                ->where('status', '!=', 'revoked')
                ->first();

            if (! $account) {
                Log::warning('Instagram webhook: no matching account found', [
                    'entry_id' => $igUserId,
                    'recipient_id' => $recipientId,
                ]);
                continue;
            }

            $account->update(['last_webhook_at' => now()]);

            // Handle Messaging entries (Direct Messages & Postbacks)
            if (! empty($entry['messaging'])) {
                foreach ($entry['messaging'] as $messagingEvent) {
                    $sender = $messagingEvent['sender'] ?? [];
                    $senderId = (string) ($sender['id'] ?? '');

                    // Ignore echo messages sent by the bot itself
                    if (! empty($messagingEvent['message']['is_echo']) || ($senderId && $senderId === $igUserId)) {
                        continue;
                    }

                    if (! empty($messagingEvent['message'])) {
                        try {
                            $this->engine->handleIncomingMessage($account, $messagingEvent['message'], $sender);
                        } catch (\Throwable $e) {
                            Log::error('Instagram handleIncomingMessage error: ' . $e->getMessage());
                        }
                    } elseif (! empty($messagingEvent['postback'])) {
                        try {
                            $postbackText = (string) ($messagingEvent['postback']['title'] ?? $messagingEvent['postback']['payload'] ?? '');
                            if ($postbackText !== '') {
                                $this->engine->handleIncomingMessage($account, [
                                    'text' => $postbackText,
                                    'mid' => $messagingEvent['postback']['mid'] ?? null,
                                ], $sender);
                            }
                        } catch (\Throwable $e) {
                            Log::error('Instagram handleIncomingPostback error: ' . $e->getMessage());
                        }
                    }
                }
            }

            // Handle Changes entries (Comments on posts and reels, or messages fallback)
            if (! empty($entry['changes'])) {
                foreach ($entry['changes'] as $change) {
                    $field = $change['field'] ?? '';
                    $value = $change['value'] ?? [];

                    if ($field === 'comments') {
                        try {
                            $this->engine->handleIncomingComment($account, $value);
                        } catch (\Throwable $e) {
                            Log::error('Instagram handleIncomingComment error: ' . $e->getMessage());
                        }
                    } elseif ($field === 'messages' && ! empty($value['message'])) {
                        try {
                            $sender = $value['sender'] ?? ['id' => ($value['from']['id'] ?? '')];
                            $this->engine->handleIncomingMessage($account, $value['message'], $sender);
                        } catch (\Throwable $e) {
                            Log::error('Instagram handleIncomingChangeMessage error: ' . $e->getMessage());
                        }
                    }
                }
            }
        }

        return response('OK', 200);
    }
}
