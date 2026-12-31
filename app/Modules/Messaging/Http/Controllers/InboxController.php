<?php

namespace App\Modules\Messaging\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Campaigns\Http\Controllers\CampaignController;
use App\Modules\Crm\Models\Contact;
use App\Modules\Foundation\Models\Organization;
use App\Modules\Messaging\Models\Conversation;
use App\Modules\Messaging\Models\Message;
use App\Modules\Messaging\Models\WebhookInbox;
use App\Modules\MetaConnection\Http\Controllers\MetaWebhookController;
use App\Modules\MetaConnection\Models\WhatsAppChannel;
use App\Services\MetaApi;
use App\Services\TemplatePayload;
use App\Shared\PhoneNumber;
use App\Shared\TenantContext;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class InboxController extends Controller
{
    private function resolveOrg(Request $request): Organization
    {
        $orgId = TenantContext::id()
            ?? $request->user()?->current_organization_id
            ?? $request->user()?->organizations()->first()?->id;

        return Organization::find($orgId);
    }

    private function drainPendingWebhooks($org): void
    {
        $pending = WebhookInbox::where('organization_id', $org->id)
            ->where('status', 'pending')
            ->take(50)
            ->get();
        if ($pending->isNotEmpty()) {
            $webhookController = app(MetaWebhookController::class);
            foreach ($pending as $wh) {
                try {
                    $webhookController->process($wh->id);
                } catch (\Throwable $t) {
                }
            }
        }
    }

    protected function getRealThreads($org, int $limit = 25, string $search = '', string $status = 'all', string $channelFilter = '', string $pinConversationId = ''): array
    {
        $this->drainPendingWebhooks($org);

        $channels = WhatsAppChannel::where('organization_id', $org->id)
            ->where('status', 'connected')
            ->get();
        $sessionChannelId = session('active_channel_id');
        $activeSessionChannel = ($sessionChannelId && $sessionChannelId !== 'all')
            ? $channels->firstWhere('id', $sessionChannelId)
            : null;
        $channelFilter = trim($channelFilter);
        $activePhoneIds = ($activeSessionChannel && ($channelFilter === '' || $channelFilter === 'All channels'))
            ? array_values(array_filter([$activeSessionChannel->phone_number_id]))
            : $channels->pluck('phone_number_id')->filter()->values()->all();

        $limit = max(10, min(500, $limit));
        $search = trim($search);
        $status = in_array($status, ['all', 'unread', 'open', 'resolved'], true) ? $status : 'all';

        $baseQuery = Conversation::where('organization_id', $org->id)
            ->when(
                ! empty($activePhoneIds),
                fn ($q) => $q->whereIn('channel_phone_number_id', $activePhoneIds),
                fn ($q) => $q->whereRaw('1 = 0')
            );

        $totalThreads = (clone $baseQuery)->count();
        $unreadThreadsCount = (clone $baseQuery)->where('unread_count', '>', 0)->count();
        $openThreadsCount = (clone $baseQuery)->where('status', '!=', 'resolved')->count();
        $resolvedThreadsCount = (clone $baseQuery)->where('status', 'resolved')->count();

        $filteredQuery = (clone $baseQuery)
            ->when($status === 'unread', fn ($q) => $q->where('unread_count', '>', 0))
            ->when($status === 'open', fn ($q) => $q->where('status', '!=', 'resolved'))
            ->when($status === 'resolved', fn ($q) => $q->where('status', 'resolved'))
            ->when($channelFilter !== '' && $channelFilter !== 'All channels', function ($q) use ($channels, $channelFilter) {
                $phoneIds = $channels->where('name', $channelFilter)->pluck('phone_number_id')->filter()->values()->all();
                if (! empty($phoneIds)) {
                    $q->whereIn('channel_phone_number_id', $phoneIds);
                } else {
                    $q->whereRaw('1 = 0');
                }
            })
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('contact_name', 'like', "%{$search}%")
                        ->orWhere('contact_phone', 'like', "%{$search}%")
                        ->orWhereHas('messages', fn ($mq) => $mq->where('content', 'like', "%{$search}%"));
                });
            });

        $matchingTotal = ($search !== '' || $status !== 'all' || ($channelFilter !== '' && $channelFilter !== 'All channels'))
            ? (clone $filteredQuery)->count()
            : $totalThreads;

        $conversations = $filteredQuery
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->take($limit)
            ->with(['messages' => fn ($q) => $q->orderBy('created_at', 'asc')])
            ->get();

        if ($pinConversationId !== '' && ! $conversations->contains(fn ($c) => (string) $c->id === $pinConversationId)) {
            $pinnedConversation = Conversation::where('organization_id', $org->id)
                ->whereKey($pinConversationId)
                ->with(['messages' => fn ($q) => $q->orderBy('created_at', 'asc')])
                ->first();
            if ($pinnedConversation) {
                $conversations = $conversations->prepend($pinnedConversation)->values();
            }
        }

        $crmNames = \App\Modules\Crm\Models\Contact::where('organization_id', $org->id)
            ->whereIn('contact_phone', $conversations->pluck('contact_phone')->filter()->unique()->values()->all())
            ->pluck('contact_name', 'contact_phone')
            ->toArray();

        $threads = $conversations->map(function ($c) use ($channels, $crmNames) {
            $lastMsg = $c->messages->last();
            $windowMinutes = $c->window_expires_at ? max(0, (int) now()->diffInMinutes($c->window_expires_at, false)) : 0;
            $channelObj = $channels->firstWhere('phone_number_id', $c->channel_phone_number_id) ?? $channels->first();
            $crmName = $crmNames[$c->contact_phone] ?? null;
            $displayName = (! empty($c->contact_name) && $c->contact_name !== 'Valued Customer' && $c->contact_name !== $c->contact_phone)
                ? $c->contact_name
                : ((! empty($crmName) && $crmName !== 'Valued Customer' && $crmName !== $c->contact_phone) ? $crmName : ($c->contact_name ?: $c->contact_phone));

            return [
                'id' => (string) $c->id,
                'contactName' => $displayName,
                'phone' => $c->contact_phone,
                'channel' => $channelObj ? $channelObj->name : 'WhatsApp',
                'lastMessage' => $lastMsg ? $lastMsg->content : 'No messages',
                'lastMessageStatus' => $lastMsg ? $lastMsg->status : null,
                'lastMessageDirection' => $lastMsg ? $lastMsg->direction : null,
                'time' => $c->last_message_at ? $c->last_message_at->timezone('Asia/Kolkata')->diffForHumans() : 'Just now',
                'unread' => $c->unread_count,
                'channelId' => $channelObj?->id,
                'assignedUserId' => $c->assigned_user_id,
                'windowRemaining' => $windowMinutes > 0 ? floor($windowMinutes / 60).'h '.($windowMinutes % 60).'m' : 'Closed',
                'stage' => $c->pipeline_stage ?: 'New',
                'label' => $c->label ?: 'Prospect',
                'status' => $c->status,
                'messages' => $c->messages->map(fn ($m) => [
                    'id' => (string) $m->id,
                    'sender' => $m->direction === 'inbound' ? 'contact' : ($m->sender_type === 'bot' ? 'bot' : 'agent'),
                    'replySource' => $m->metadata['reply_source'] ?? null,
                    'text' => $m->content,
                    'time' => $m->created_at ? $m->created_at->timezone('Asia/Kolkata')->format('h:i A') : '',
                    'status' => $m->status ?? 'sent',
                    'failureReason' => $m->metadata['failure_reason'] ?? null,
                    'attachment' => ! empty($m->metadata['media_path']) ? ['name' => $m->metadata['filename'] ?? 'Attachment', 'type' => $m->type === 'image' ? 'image' : 'document', 'url' => '/inbox/messages/'.$m->id.'/attachment'] : null,
                ])->values()->all(),
            ];
        })->values()->all();

        return [
            'threads' => $threads,
            'pagination' => [
                'loaded' => count($threads),
                'total' => $matchingTotal,
                'hasMore' => count($threads) < $matchingTotal,
                'perPage' => 25,
                'counts' => [
                    'all' => $totalThreads,
                    'unread' => $unreadThreadsCount,
                    'open' => $openThreadsCount,
                    'resolved' => $resolvedThreadsCount,
                ],
            ],
        ];
    }

    public function index(Request $request): Response
    {
        $org = $this->resolveOrg($request);
        $limit = max(25, min(200, (int) $request->query('limit', 25)));
        $search = trim((string) $request->query('search', ''));
        $status = trim((string) $request->query('status', 'all'));
        $channelFilter = trim((string) $request->query('channel', ''));
        $pinConversationId = trim((string) $request->query('conversation_id', ''));
        $result = $this->getRealThreads($org, $limit, $search, $status, $channelFilter, $pinConversationId);
        $sessionChannelId = session('active_channel_id');
        $channels = WhatsAppChannel::where('organization_id', $org->id)
            ->where('status', 'connected')
            ->orderByDesc('is_default')
            ->get();
        $activeChannel = ($sessionChannelId && $sessionChannelId !== 'all')
            ? $channels->firstWhere('id', $sessionChannelId)
            : null;
        if ($activeChannel) {
            $channels = $channels->sortByDesc(fn ($c) => $c->id === $activeChannel->id)->values();
        }
        $channel = $activeChannel ?? $channels->where('is_default', true)->first() ?? $channels->first();
        $metaTemplates = $channel ? app(CampaignController::class)->getMetaTemplates($channel) : [];

        return Inertia::render('inbox/index', [
            'initialThreads' => $result['threads'],
            'initialConversationId' => $pinConversationId !== '' ? $pinConversationId : null,
            'threadsPagination' => $result['pagination'],
            'channels' => $channels,
            'metaTemplates' => $metaTemplates,
            'members' => $org->users()->get(['users.id', 'name']),
        ]);
    }

    public function sync(Request $request): JsonResponse
    {
        $org = $this->resolveOrg($request);
        $limit = max(25, min(500, (int) $request->query('limit', 25)));
        $search = trim((string) $request->query('search', ''));
        $status = trim((string) $request->query('status', 'all'));
        $channelFilter = trim((string) $request->query('channel', ''));
        $pinConversationId = trim((string) $request->query('conversation_id', ''));
        $result = $this->getRealThreads($org, $limit, $search, $status, $channelFilter, $pinConversationId);

        return response()->json([
            'success' => true,
            'threads' => $result['threads'],
            'pagination' => $result['pagination'],
        ]);
    }

    public function reply(Request $request): JsonResponse
    {
        $request->validate(['conversation_id' => 'required|uuid']);
        $conversation = Conversation::findOrFail($request->input('conversation_id'));
        $type = $request->input('type') ?: 'text';
        $text = trim((string) $request->input('message', ''));
        $metadata = [];
        $message = Message::create([
            'organization_id' => $conversation->organization_id, 'conversation_id' => $conversation->id,
            'direction' => 'outbound', 'sender_type' => 'agent', 'sender_id' => (string) $request->user()->id,
            'type' => in_array($type, ['text', 'template', 'image', 'document']) ? $type : 'text',
            'content' => $text ?: ($request->input('template_name') ?: $request->file('attachment')?->getClientOriginalName() ?: 'Attachment'),
            'status' => 'queued',
        ]);

        try {
            $data = $request->validate([
                'type' => 'nullable|in:text,template,image,document',
                'template_name' => 'nullable|string', 'template_language' => 'nullable|string', 'message' => 'nullable|string|max:4096',
                'parameters' => 'nullable|array', 'parameters.*' => 'nullable|string|max:2000',
                'header_url' => 'nullable|url:https', 'header_parameters' => 'nullable|array', 'header_parameters.*' => 'nullable|string|max:2000',
                'button_parameters' => 'nullable|array', 'button_parameters.*' => 'nullable|string|max:2000',
                'header_file' => 'nullable|file|max:102400',
                'attachment' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf,txt,csv,doc,docx,xls,xlsx,ppt,pptx|max:51200',
            ]);
            $channel = WhatsAppChannel::where('organization_id', $conversation->organization_id)->where('phone_number_id', $conversation->channel_phone_number_id)->where('status', 'connected')->first();
            abort_unless($channel, 422, 'This WhatsApp sender is disconnected. Reconnect it before sending.');
            $payload = ['to' => preg_replace('/\D/', '', $conversation->contact_phone)];
            if ($type === 'template') {
                abort_unless($conversation->is_opted_in, 422, 'This contact has opted out.');
                $template = collect(app(CampaignController::class)->getMetaTemplates($channel))->first(fn ($t) => $t['name'] === ($data['template_name'] ?? '') && $t['language'] === ($data['template_language'] ?? ''));
                abort_unless($template, 422, 'Choose an approved template for this conversation’s number.');
                $text = $template['body'] ?? $message->content;
                $message->update(['content' => $text]);
                $file = $request->file('header_file');
                if ($file) {
                    $header = collect($template['components'] ?? [])->firstWhere('type', 'HEADER');
                    $format = strtoupper($template['headerFormat'] ?? $header['format'] ?? '');
                    $rules = match ($format) {
                        'IMAGE' => ['required', 'file', 'mimetypes:image/jpeg,image/png', 'max:5120'],
                        'VIDEO' => ['required', 'file', 'mimetypes:video/mp4,video/3gpp', 'max:16384'],
                        'DOCUMENT' => ['required', 'file', 'mimetypes:application/pdf', 'max:102400'],
                        default => throw ValidationException::withMessages(['header_file' => 'This template has no media header. Choose an image, video, or document template.']),
                    };
                    $request->validate(['header_file' => $rules]);
                    abort_if(! empty($data['header_url']), 422, 'Choose either a header upload or an HTTPS URL.');
                    $preview = app(TemplatePayload::class)->build($template, [...$data, 'header_media_id' => 'pending-upload']);
                    $message->update(['content' => $preview['content']]);
                    $mediaId = $this->uploadMedia($channel, $file);
                    $data['header_media_id'] = $mediaId;
                    $data['header_filename'] = basename($file->getClientOriginalName());
                    $metadata = ['header_media_id' => $mediaId, 'header_filename' => $data['header_filename']];
                }
                $built = app(TemplatePayload::class)->build($template, $data);
                $payload += ['type' => 'template', 'template' => $built['template']];
                $text = $built['content'];
            } else {
                abort_unless($conversation->isWindowOpen(), 422, 'The customer-service window is closed. Send an approved template.');
                if ($request->hasFile('attachment')) {
                    $file = $request->file('attachment');
                    $mime = $file->getMimeType();
                    $type = str_starts_with($mime, 'image/') ? 'image' : 'document';
                    $metadata = [
                        'media_path' => $file->store('messages/'.$conversation->organization_id, 'local'),
                        'mime_type' => $mime, 'filename' => basename($file->getClientOriginalName()),
                    ];
                    $text = $text ?: $metadata['filename'];
                    $message->update(['content' => $text, 'type' => $type, 'metadata' => $metadata]);
                    $mediaId = $this->uploadMedia($channel, $file);
                    $payload += ['type' => $type, $type => ['id' => $mediaId, ...($text ? ['caption' => $text] : []), ...($type === 'document' ? ['filename' => $metadata['filename']] : [])]];
                } else {
                    abort_unless($text !== '', 422, 'Enter a message.');
                    $payload += ['type' => 'text', 'text' => ['body' => $text, 'preview_url' => false]];
                }
            }
            $message->update(['content' => $text, 'type' => $type, 'metadata' => $metadata]);
            $wamid = app(MetaApi::class)->send($channel, $payload);
            $message->update(['wamid' => $wamid, 'status' => 'sent']);
        } catch (\Throwable $error) {
            $reason = $error instanceof ValidationException
                ? collect($error->errors())->flatten()->implode(' ')
                : ($error instanceof ConnectionException ? 'Could not connect to Meta: '.$error->getMessage() : $error->getMessage());
            $message->update(['status' => 'failed', 'metadata' => [...$metadata, 'failure_reason' => $reason]]);
            $conversation->update(['last_message_at' => now()]);

            return response()->json(['success' => false, 'message' => $reason, 'chat_message' => $this->messageResponse($message)], 422);
        }
        $conversation->update(['last_message_at' => now()]);

        return response()->json(['success' => true, 'message' => $this->messageResponse($message)]);
    }

    private function uploadMedia(WhatsAppChannel $channel, UploadedFile $file): string
    {
        $media = Http::withToken($channel->access_token)->timeout(60)
            ->attach('file', $file->getContent(), basename($file->getClientOriginalName()), ['Content-Type' => $file->getMimeType()])
            ->post(MetaApi::base().'/'.$channel->phone_number_id.'/media', ['messaging_product' => 'whatsapp', 'type' => $file->getMimeType()]);
        if (! $media->successful() || ! $media->json('id')) {
            throw ValidationException::withMessages(['header_file' => MetaApi::errorMessage($media->json('error', []), 'Meta could not upload the attachment.')]);
        }

        return (string) $media->json('id');
    }

    private function messageResponse(Message $message): array
    {
        $metadata = $message->metadata ?? [];

        return [
            'id' => (string) $message->id, 'sender' => 'agent', 'text' => $message->content,
            'time' => $message->created_at->timezone(TenantContext::timezone())->format('h:i A'),
            'status' => $message->status, 'failureReason' => $metadata['failure_reason'] ?? null,
            'attachment' => ! empty($metadata['media_path']) ? ['name' => $metadata['filename'], 'type' => $message->type, 'url' => '/inbox/messages/'.$message->id.'/attachment'] : null,
        ];
    }

    public function attachment(string $id)
    {
        $message = Message::findOrFail($id);
        $meta = $message->metadata;
        abort_unless(! empty($meta['media_path']) && Storage::disk('local')->exists($meta['media_path']), 404);

        return Storage::disk('local')->download($meta['media_path'], $meta['filename'] ?? 'attachment', ['X-Content-Type-Options' => 'nosniff']);
    }

    public function markRead(Request $request, string $id)
    {
        Conversation::findOrFail($id)->update(['unread_count' => 0]);

        return response()->json(['success' => true]);
    }

    public function assign(Request $request, string $id)
    {
        $data = $request->validate(['assigned_user_id' => 'nullable|integer', 'resume_bot' => 'nullable|boolean']);
        $conversation = Conversation::findOrFail($id);
        $userId = $data['assigned_user_id'] ?? null;
        abort_unless($request->user()->isAdminOf(TenantContext::get()) || $request->user()->isSuperAdmin(), 403);
        abort_if($userId && ! TenantContext::get()->users()->where('users.id', $userId)->exists(), 422, 'Choose a member of this workspace.');
        $conversation->update(['assigned_user_id' => $userId, 'bot_state' => $request->boolean('resume_bot') ? null : ['handoff' => true]]);

        return response()->json(['success' => true]);
    }

    public function updateContact(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'conversation_id' => 'required|string',
            'contact_name' => 'required|string|max:100',
            'status' => 'nullable|string|in:open,resolved,bot_handled',
            'pipeline_stage' => 'nullable|string|max:50',
            'label' => 'nullable|string|max:50',
        ]);

        $org = $this->resolveOrg($request);
        $conversation = Conversation::where('organization_id', $org->id)
            ->where('id', $validated['conversation_id'])
            ->first();

        if (! $conversation) {
            return response()->json(['success' => false, 'message' => 'Conversation not found'], 404);
        }

        $updateData = [
            'contact_name' => trim($validated['contact_name']),
        ];

        if (! empty($validated['status'])) {
            $updateData['status'] = $validated['status'];
        }

        if (! empty($validated['pipeline_stage'])) {
            $updateData['pipeline_stage'] = $validated['pipeline_stage'];
        }

        if (! empty($validated['label'])) {
            $updateData['label'] = $validated['label'];
        }

        $conversation->update($updateData);

        return response()->json([
            'success' => true,
            'message' => 'Contact and pipeline details updated successfully',
            'contact_name' => $conversation->contact_name,
            'status' => $conversation->status,
            'pipeline_stage' => $conversation->pipeline_stage,
            'label' => $conversation->label,
        ]);
    }

    public function startConversation(Request $request): JsonResponse
    {
        $data = $request->validate(['phone' => 'required|string|max:30', 'name' => 'nullable|string|max:100', 'channel_id' => 'required|uuid', 'consent_confirmed' => 'accepted']);
        $org = $this->resolveOrg($request);
        $channel = WhatsAppChannel::where('status', 'connected')->findOrFail($data['channel_id']);
        $phone = (new PhoneNumber($data['phone']))->getE164();
        abort_if(Contact::where('contact_phone', $phone)->where('is_opted_in', false)->exists(), 422, 'This contact opted out.');
        $conversation = Conversation::firstOrCreate(['organization_id' => $org->id, 'channel_phone_number_id' => $channel->phone_number_id, 'contact_phone' => $phone], ['channel_id' => $channel->id, 'contact_name' => $data['name'] ?? $phone, 'is_opted_in' => true, 'status' => 'open']);
        $request->merge(['conversation_id' => $conversation->id]);
        $reply = $this->reply($request);
        if (! $reply->isSuccessful()) {
            return response()->json([...$reply->getData(true), 'conversation_id' => $conversation->id], $reply->getStatusCode());
        }

        return response()->json([
            'success' => true,
            'conversation_id' => $conversation->id,
            'message' => 'Message accepted by Meta.',
            'chat_message' => $reply->getData(true)['message'] ?? null,
            'meta_delivered' => true,
        ]);
    }

    public function simulateInbound(Request $request): JsonResponse
    {
        abort_unless(app()->environment('local', 'testing'), 403, 'Simulation is available in development only.');

        return response()->json(['success' => false, 'message' => 'Use a signed webhook payload to test the complete message flow.'], 422);
    }

    public function history(Request $request): Response
    {
        $org = $this->resolveOrg($request);
        $sessionChannelId = session('active_channel_id');
        $activeChannel = ($sessionChannelId && $sessionChannelId !== 'all')
            ? WhatsAppChannel::where('organization_id', $org->id)->where('status', 'connected')->whereKey($sessionChannelId)->first()
            : null;

        $conversations = Conversation::where('organization_id', $org->id)
            ->when($activeChannel?->phone_number_id, fn ($q, $phoneId) => $q->where('channel_phone_number_id', $phoneId))
            ->with(['messages' => fn ($q) => $q->orderBy('created_at', 'asc')])
            ->orderByDesc('updated_at')
            ->paginate(20)
            ->withQueryString();

        $defaultChannel = $activeChannel?->name
            ?? WhatsAppChannel::where('organization_id', $org->id)
                ->where('status', 'connected')
                ->value('name')
            ?? 'WhatsApp';

        $sessions = $conversations->map(function ($c) use ($defaultChannel) {
            $msgs = $c->messages;
            $firstMsg = $msgs->first();
            $lastMsg = $msgs->last();
            $duration = '5m';
            if ($firstMsg && $lastMsg && $firstMsg->created_at && $lastMsg->created_at) {
                $mins = max(1, $firstMsg->created_at->diffInMinutes($lastMsg->created_at));
                $duration = $mins >= 60 ? floor($mins / 60).'h '.($mins % 60).'m' : $mins.'m';
            }

            return [
                'id' => (string) $c->id,
                'contactName' => $c->contact_name ?: $c->contact_phone,
                'phone' => $c->contact_phone,
                'channel' => $defaultChannel,
                'agent' => 'Support Agent',
                'status' => $c->status === 'resolved' ? 'Resolved' : ($c->status === 'bot_handled' ? 'Auto-Closed' : 'Active'),
                'messagesCount' => $msgs->count(),
                'duration' => $duration,
                'closedAt' => $c->updated_at ? $c->updated_at->timezone('Asia/Kolkata')->format('M d, h:i A') : 'Recently',
                'summary' => $lastMsg ? $lastMsg->content : 'No messages recorded',
                'transcript' => $msgs->map(fn ($m) => [
                    'sender' => $m->direction === 'inbound' ? 'contact' : ($m->sender_type === 'bot' ? 'bot' : 'agent'),
                    'text' => $m->content,
                    'time' => $m->created_at ? $m->created_at->timezone('Asia/Kolkata')->format('h:i A') : '',
                ])->values()->all(),
            ];
        })->values()->all();

        return Inertia::render('inbox/history', [
            'initialSessions' => $sessions,
        ]);
    }

    public function stages(Request $request): Response
    {
        $org = $this->resolveOrg($request);
        $sessionChannelId = session('active_channel_id');
        $activeChannel = ($sessionChannelId && $sessionChannelId !== 'all')
            ? WhatsAppChannel::where('organization_id', $org->id)->where('status', 'connected')->whereKey($sessionChannelId)->first()
            : null;

        $conversations = Conversation::where('organization_id', $org->id)
            ->when($activeChannel?->phone_number_id, fn ($q, $phoneId) => $q->where('channel_phone_number_id', $phoneId))
            ->with(['messages' => fn ($q) => $q->latest()->take(1)])
            ->orderByDesc('updated_at')
            ->get();

        $leads = $conversations->map(function ($c) {
            $lastMsg = $c->messages->first();
            $daysInStage = $c->updated_at ? max(1, (int) $c->updated_at->diffInDays(now())) : 1;
            $interestMeta = $c->bot_state['interest'] ?? null;

            return [
                'id' => (string) $c->id,
                'contactName' => $c->contact_name ?: $c->contact_phone,
                'phone' => $c->contact_phone,
                'dealValue' => 0,
                'interest' => $c->label ?: 'WhatsApp Prospect',
                'interestTopic' => $interestMeta['topic'] ?? null,
                'interestTrigger' => $interestMeta['trigger_text'] ?? null,
                'interestDetectedAt' => $interestMeta['detected_at'] ?? null,
                'stage' => in_array($c->pipeline_stage, ['New', 'Interested', 'Qualified', 'Proposal', 'Won', 'Lost']) ? $c->pipeline_stage : 'New',
                'daysInStage' => $daysInStage,
                'lastActive' => $c->last_message_at ? $c->last_message_at->timezone('Asia/Kolkata')->diffForHumans() : 'Just now',
                'lastMessage' => $lastMsg ? $lastMsg->content : '',
                'status' => $c->status,
            ];
        })->values()->all();

        return Inertia::render('inbox/stages', [
            'initialLeads' => $leads,
        ]);
    }

    public function updateStage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'conversation_id' => 'required|string',
            'stage' => 'required|string',
        ]);

        $org = $this->resolveOrg($request);
        $conversation = Conversation::where('organization_id', $org->id)
            ->where('id', $validated['conversation_id'])
            ->first();

        if (! $conversation) {
            return response()->json(['success' => false, 'message' => 'Conversation not found'], 404);
        }

        $conversation->update(['pipeline_stage' => $validated['stage']]);

        return response()->json(['success' => true, 'message' => 'Stage updated successfully']);
    }
}
