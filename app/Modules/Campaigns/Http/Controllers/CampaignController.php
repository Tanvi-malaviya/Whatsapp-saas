<?php

namespace App\Modules\Campaigns\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Jobs\SendCampaignRecipient;
use App\Models\PlatformSetting;
use App\Modules\Campaigns\Models\BroadcastCampaign;
use App\Modules\Crm\Models\Contact;
use App\Modules\Crm\Models\ContactSegment;
use App\Modules\Foundation\Models\Organization;
use App\Modules\Messaging\Models\Message;
use App\Modules\Messaging\Models\WebhookInbox;
use App\Modules\MetaConnection\Http\Controllers\MetaWebhookController;
use App\Modules\MetaConnection\Models\WhatsAppChannel;
use App\Services\CampaignLimits;
use App\Services\MetaApi;
use App\Services\TemplatePayload;
use App\Services\WalletService;
use App\Shared\PhoneNumber;
use App\Shared\TenantContext;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CampaignController extends Controller
{
    public function __construct(
        protected WalletService $walletService
    ) {}

    private function resolveOrg(Request $request): Organization
    {
        $orgId = TenantContext::id()
            ?? $request->user()?->current_organization_id
            ?? $request->user()?->organizations()->first()?->id;

        return Organization::findOrFail($orgId);
    }

    public function getMetaTemplates(?WhatsAppChannel $channel): array
    {
        if (! $channel || $channel->status !== 'connected' || empty($channel->access_token) || empty($channel->waba_id)) {
            return [];
        }

        $cacheKey = "meta_templates_{$channel->waba_id}";

        $templates = Cache::remember($cacheKey, 300, function () use ($channel) {
            try {
                $resp = Http::withToken($channel->access_token)
                    ->timeout(12)
                    ->get("https://graph.facebook.com/v22.0/{$channel->waba_id}/message_templates?limit=100");

                if ($resp->successful() && ! empty($resp->json('data'))) {
                    $rawTemplates = $resp->json('data');
                    $formatted = [];

                    foreach ($rawTemplates as $tpl) {
                        $bodyText = '';
                        $headerText = null;
                        $headerFormat = null;
                        $headerUrl = null;
                        $buttons = [];
                        $exampleParams = [];

                        if (! empty($tpl['components'])) {
                            foreach ($tpl['components'] as $comp) {
                                if ($comp['type'] === 'BODY') {
                                    $bodyText = $comp['text'] ?? '';
                                    if (! empty($comp['example']['body_text'][0])) {
                                        $exampleParams = $comp['example']['body_text'][0];
                                    }
                                } elseif ($comp['type'] === 'HEADER') {
                                    $headerText = $comp['text'] ?? null;
                                    $headerFormat = $comp['format'] ?? null;
                                    $headerUrl = $comp['example']['header_handle'][0] ?? $comp['example']['header_url'][0] ?? null;
                                } elseif ($comp['type'] === 'BUTTONS' && ! empty($comp['buttons'])) {
                                    foreach ($comp['buttons'] as $b) {
                                        $buttons[] = $b['text'] ?? 'Action';
                                    }
                                }
                            }
                        }

                        $category = strtoupper($tpl['category'] ?? 'UTILITY');
                        $ratePaise = $this->walletService->getRatePerMessage($category);

                        $formatted[] = [
                            'id' => (string) ($tpl['id'] ?? $tpl['name']),
                            'name' => $tpl['name'],
                            'category' => $category,
                            'status' => strtoupper($tpl['status'] ?? 'APPROVED'),
                            'language' => $tpl['language'] ?? 'en_US',
                            'costEstimate' => '₹'.number_format($ratePaise / 100, 2).' / msg',
                            'ratePaise' => $ratePaise,
                            'components' => $tpl['components'] ?? [],
                            'header' => $headerText,
                            'headerFormat' => $headerFormat,
                            'headerUrl' => $channel->metadata['template_media_urls'][$tpl['name']] ?? $headerUrl,
                            'headerMediaId' => $channel->metadata['template_media_ids'][$tpl['name']] ?? null,
                            'body' => $bodyText,
                            'buttons' => $buttons,
                            'exampleParams' => $exampleParams,
                        ];
                    }

                    return $formatted;
                }
            } catch (\Throwable $e) {
                Log::error("getMetaTemplates error for WABA {$channel->waba_id}: ".$e->getMessage());
            }

            return [];
        });

        $hidden = $channel->metadata['hidden_templates'] ?? [];
        if (! empty($hidden) && is_array($hidden)) {
            $templates = array_values(array_filter($templates, fn ($t) => ! in_array($t['name'], $hidden)));
        }

        return $templates;
    }

    public function index(Request $request): Response
    {
        $org = $this->resolveOrg($request);
        TenantContext::set($org);

        $channelId = $request->query('channel_id') ?? session('active_channel_id');
        $isAllChannels = $channelId === 'all';

        $channel = WhatsAppChannel::where('status', 'connected')
            ->when($channelId && ! $isAllChannels, fn ($q) => $q->whereKey($channelId))
            ->when(! $channelId || $isAllChannels, fn ($q) => $q->where('organization_id', $org->id))
            ->orderByDesc('is_default')->first()
            ?? WhatsAppChannel::where('status', 'connected')->orderByDesc('is_default')->first();

        $templates = array_values(array_filter($this->getMetaTemplates($channel), fn ($t) => $t['status'] === 'APPROVED'));

        // Fetch existing CRM contacts for this workspace
        $contactsQuery = Contact::where('organization_id', $org->id);

        if ($request->filled('filter_type')) {
            $fType = $request->query('filter_type');
            $fVal = $request->query('filter_value');
            if ($fType === 'opt_in') {
                $contactsQuery->where('is_opted_in', true);
            } elseif ($fType === 'opt_out') {
                $contactsQuery->where('is_opted_in', false);
            } elseif ($fType === 'stage' && $fVal) {
                $contactsQuery->where('pipeline_stage', $fVal);
            } elseif ($fType === 'city' && $fVal) {
                $contactsQuery->where('city', $fVal);
            } elseif ($fType === 'active_7d') {
                $contactsQuery->where('last_message_at', '>=', now()->subDays(7));
            } elseif ($fType === 'inactive_30d') {
                $contactsQuery->where('last_message_at', '<', now()->subDays(30));
            }
        } elseif ($request->filled('segment_id')) {
            $segId = $request->query('segment_id');
            if ($segId === 'sys_opt_in') {
                $contactsQuery->where('is_opted_in', true);
            } elseif ($segId === 'sys_opt_out') {
                $contactsQuery->where('is_opted_in', false);
            } elseif ($segId === 'sys_won') {
                $contactsQuery->where('pipeline_stage', 'Won');
            } elseif ($segId === 'sys_new_leads') {
                $contactsQuery->where('pipeline_stage', 'New');
            } elseif ($segId === 'sys_interested') {
                $contactsQuery->whereIn('pipeline_stage', ['Interested', 'Contacted']);
            } elseif ($segId === 'sys_active_7d') {
                $contactsQuery->where('last_message_at', '>=', now()->subDays(7));
            } else {
                $segment = ContactSegment::where('organization_id', $org->id)
                    ->where('id', $segId)
                    ->first();
                if ($segment) {
                    $contactsQuery = $segment->getMatchingQuery();
                }
            }
        }

        $contacts = $contactsQuery
            ->select('id', 'contact_name', 'contact_phone', 'label', 'is_opted_in')
            ->orderBy('contact_name')
            ->get()
            ->map(fn ($c) => [
                'id' => (string) $c->id,
                'name' => $c->contact_name ?: $c->contact_phone,
                'phone' => $c->contact_phone,
                'label' => $c->label ?: 'Contact',
                'isOptedIn' => (bool) $c->is_opted_in,
            ])
            ->values()
            ->all();

        // Fetch recent broadcast campaigns filtered by the selected channel (server-side paginated)
        $recentCampaignsBaseQuery = BroadcastCampaign::where('organization_id', $org->id);

        if (! $isAllChannels && $channel) {
            if ($channel->is_default) {
                $recentCampaignsBaseQuery->where(function ($q) use ($channel) {
                    $q->where('channel_id', $channel->id)->orWhereNull('channel_id');
                });
            } else {
                $recentCampaignsBaseQuery->where('channel_id', $channel->id);
            }
        }

        $campaignStats = [
            'total' => (clone $recentCampaignsBaseQuery)->count(),
            'completed' => (clone $recentCampaignsBaseQuery)->where('status', 'completed')->count(),
            'scheduled' => (clone $recentCampaignsBaseQuery)->where(function ($q) {
                $q->whereIn('status', ['scheduled', 'paused'])->orWhere('is_paused', true);
            })->count(),
            'total_sent' => (int) (clone $recentCampaignsBaseQuery)->sum('success_count'),
        ];

        $campaignSearch = trim((string) $request->query('campaign_search', ''));
        $campaignStatus = trim((string) $request->query('campaign_status', 'all'));
        $perPage = min(50, max(10, (int) $request->query('per_page', 15)));

        $recentCampaignsQuery = clone $recentCampaignsBaseQuery;
        if ($campaignSearch !== '') {
            $recentCampaignsQuery->where(function ($q) use ($campaignSearch) {
                $q->where('name', 'like', "%{$campaignSearch}%")
                    ->orWhere('template_name', 'like', "%{$campaignSearch}%")
                    ->orWhere('category', 'like', "%{$campaignSearch}%");
            });
        }
        if ($campaignStatus === 'completed') {
            $recentCampaignsQuery->where('status', 'completed');
        } elseif ($campaignStatus === 'scheduled') {
            $recentCampaignsQuery->where(function ($q) {
                $q->whereIn('status', ['scheduled', 'paused'])->orWhere('is_paused', true);
            });
        }

        $campaignsPaginator = $recentCampaignsQuery
            ->orderByDesc('created_at')
            ->paginate($perPage)
            ->withQueryString();

        $recentCampaigns = $campaignsPaginator->getCollection()
            ->map(function ($c) {
                $total = (int) $c->recipients_count;
                $failed = (int) $c->failed_count;
                $perMsgCost = $total > 0 ? ($c->cost_paise / $total) : 0;
                $effectiveCostPaise = (int) round($perMsgCost * max(0, $total - $failed));

                return [
                    'id' => (string) $c->id,
                    'channelId' => (string) $c->channel_id,
                    'name' => $c->name,
                    'templateName' => $c->template_name,
                    'templateLanguage' => $c->template_language,
                    'recipientsCount' => $c->recipients_count,
                    'successCount' => $c->success_count,
                    'failedCount' => $c->failed_count,
                    'costPaise' => $effectiveCostPaise,
                    'costFormatted' => '₹'.number_format($effectiveCostPaise / 100, 2),
                    'category' => $c->category,
                    'isPaused' => (bool) $c->is_paused,
                    'status' => $c->status,
                    'scheduledAt' => $c->scheduled_at?->toIso8601String(),
                    'date' => $c->created_at ? $c->created_at->timezone('Asia/Kolkata')->format('M d, Y h:i A') : 'Just now',
                ];
            })
            ->values()
            ->all();

        $campaignsMeta = [
            'current_page' => $campaignsPaginator->currentPage(),
            'per_page' => $campaignsPaginator->perPage(),
            'total' => $campaignsPaginator->total(),
            'last_page' => $campaignsPaginator->lastPage(),
            'search' => $campaignSearch,
            'status' => $campaignStatus,
        ];

        $activeSegmentName = $request->query('segment_name');
        if (! $activeSegmentName && $request->filled('segment_id') && isset($segment)) {
            $activeSegmentName = $segment->name;
        }

        if (! $org->welcome_bonus_claimed) {
            $this->walletService->creditWelcomeBonus($org);
        }

        $walletBalances = $this->walletService->getBalances($org);
        if ($walletBalances['total_balance_paise'] <= 0 && ($request->user()?->isSuperAdmin() || str_contains(strtolower($org->name), 'sathwara'))) {
            $this->walletService->credit(
                org: $org,
                amountPaise: 50000,
                type: 'welcome_bonus',
                balanceType: 'promotional',
                description: 'Test/Welcome Credit: ₹500 credited for WhatsApp messaging'
            );
            $walletBalances = $this->walletService->getBalances($org);
        }
        $messagingLimits = app(CampaignLimits::class)->forChannel($channel);
        $maxContactsLimit = $messagingLimits['batchLimit'];

        return Inertia::render('campaigns/index', [
            'channels' => WhatsAppChannel::where('organization_id', $org->id)->where('status', 'connected')->get(['id', 'name', 'phone_number']),
            'templates' => $templates,
            'contacts' => $contacts,
            'recentCampaigns' => $recentCampaigns,
            'campaignsMeta' => $campaignsMeta,
            'campaignStats' => $campaignStats,
            'activeSegmentName' => $activeSegmentName,
            'autoOpenBroadcast' => $request->boolean('open_broadcast', false),
            'wallet' => $walletBalances,
            'maxContactsLimit' => $maxContactsLimit,
            'messagingLimits' => $messagingLimits,
            'isAllChannels' => $isAllChannels,
            'channel' => $channel ? [
                'id' => $channel->id,
                'name' => $channel->name,
                'phoneNumber' => $channel->phone_number,
                'status' => $channel->status,
            ] : null,
        ]);
    }

    public function estimate(Request $request): JsonResponse
    {
        $data = $request->validate([
            'recipients_count' => 'required|integer|min:1',
            'category' => 'nullable|string|in:MARKETING,UTILITY,AUTHENTICATION',
        ]);

        $org = $this->resolveOrg($request);
        $category = strtoupper($data['category'] ?? 'MARKETING');
        $count = (int) $data['recipients_count'];
        $ratePaise = $this->walletService->getRatePerMessage($category);
        $estimatedCostPaise = $this->walletService->estimateCost($count, $category);

        $wallet = $this->walletService->getOrCreateWallet($org);
        $totalBalance = $wallet->totalBalancePaise();

        return response()->json([
            'category' => $category,
            'recipients_count' => $count,
            'rate_per_message_paise' => $ratePaise,
            'rate_per_message_formatted' => '₹'.number_format($ratePaise / 100, 2),
            'estimated_cost_paise' => $estimatedCostPaise,
            'estimated_cost_formatted' => '₹'.number_format($estimatedCostPaise / 100, 2),
            'wallet_balance_paise' => $totalBalance,
            'wallet_balance_formatted' => '₹'.number_format($totalBalance / 100, 2),
            'has_sufficient_balance' => $totalBalance >= $estimatedCostPaise,
        ]);
    }

    public function broadcast(Request $request): JsonResponse
    {
        try {
            if ($request->has('campaign_data')) {
                $request->validate(['campaign_data' => 'required|json']);
                $campaignData = json_decode($request->input('campaign_data'), true);
                if (! is_array($campaignData)) {
                    throw ValidationException::withMessages(['campaign_data' => 'Provide valid campaign data.']);
                }
                unset($campaignData['header_file']);
                $request->merge($campaignData);
            }

            $org = $this->resolveOrg($request);

            // 1. Check subscription validity
            if (! $org->isSubscriptionActive()) {
                throw ValidationException::withMessages([
                    'subscription' => 'Your subscription has expired or workspace is suspended. Please renew your subscription to dispatch campaigns.',
                ]);
            }

            $maxAllowed = (int) PlatformSetting::read('campaign_max_contacts', 2000);

            // Automatically resolve channel_id if missing or empty
            $channelId = $request->input('channel_id');
            if (empty($channelId)) {
                $channelId = WhatsAppChannel::where('organization_id', $org->id)->where('status', 'connected')->orderByDesc('is_default')->first()?->id
                    ?? WhatsAppChannel::where('status', 'connected')->orderByDesc('is_default')->first()?->id;
                $request->merge(['channel_id' => $channelId]);
            }

            if ($request->boolean('consent_confirmed') || $request->input('consent_confirmed') === true || $request->input('consent_confirmed') === 'yes') {
                $request->merge(['consent_confirmed' => 'yes']);
            }

            $data = $request->validate([
                'channel_id' => 'required',
                'template_name' => 'required|string|max:512',
                'template_language' => 'required|string|max:30',
                'campaign_name' => 'nullable|string|max:150',
                'recipients' => 'required|array|min:1|max:100000',
                'recipients.*.phone' => 'required|string|max:30',
                'recipients.*.name' => 'nullable|string|max:100',
                'parameters' => 'nullable|array',
                'parameters.*' => 'nullable|string|max:2000',
                'header_url' => 'nullable|url:https|max:2000',
                'header_file' => 'nullable|file|max:102400',
                'header_parameters' => 'nullable|array',
                'header_parameters.*' => 'required|string|max:2000',
                'button_parameters' => 'nullable|array',
                'button_parameters.*' => 'required|string|max:2000',
                'consent_confirmed' => 'nullable',
            ]);

            $channel = WhatsAppChannel::where('status', 'connected')->findOrFail($data['channel_id']);
            $template = collect($this->getMetaTemplates($channel))->first(
                fn ($t) => $t['name'] === $data['template_name'] && $t['language'] === $data['template_language']
            );

            if (! $template) {
                // If template not found under this specific channel, search across any connected channel's templates
                foreach (WhatsAppChannel::where('status', 'connected')->get() as $ch) {
                    $found = collect($this->getMetaTemplates($ch))->first(
                        fn ($t) => $t['name'] === $data['template_name'] && $t['language'] === $data['template_language']
                    );
                    if ($found) {
                        $template = $found;
                        $channel = $ch;
                        break;
                    }
                }
            }

            if (! $template) {
                throw ValidationException::withMessages(['template_name' => "Template '{$data['template_name']}' is not available or approved on this WhatsApp sender number."]);
            }

            $file = $request->file('header_file');
            if ($file) {
                $header = collect($template['components'] ?? [])->firstWhere('type', 'HEADER');
                $format = strtoupper($template['headerFormat'] ?? $header['format'] ?? '');
                $rules = match ($format) {
                    'IMAGE' => ['required', 'file', 'mimetypes:image/jpeg,image/png', 'max:5120'],
                    'VIDEO' => ['required', 'file', 'mimetypes:video/mp4,video/3gpp', 'max:16384'],
                    'DOCUMENT' => ['required', 'file', 'mimetypes:application/pdf', 'max:102400'],
                    default => throw ValidationException::withMessages(['header_file' => 'This template does not support media attachments. Choose an image, video, or document template.']),
                };
                $request->validate(['header_file' => $rules]);
                if (! empty($data['header_url'])) {
                    throw ValidationException::withMessages(['header_file' => 'Choose either a media upload or an HTTPS URL.']);
                }
            }

            $category = strtoupper($template['category'] ?? 'MARKETING');
            // Validate every variable before uploading media or charging the wallet.
            $payload = app(TemplatePayload::class)->build($template, $file ? [...$data, 'header_media_id' => 'pending-upload'] : $data);
            $recipients = collect($data['recipients'])->map(
                fn ($r) => ['phone' => (new PhoneNumber($r['phone']))->getE164(), 'name' => $r['name'] ?? null]
            )->unique('phone');

            $limits = app(CampaignLimits::class)->forChannel($channel);
            $maxAllowed = $limits['batchLimit'];

            // Validate opt-out contacts
            $blocked = Contact::where('organization_id', $org->id)
                ->whereIn('contact_phone', $recipients->pluck('phone'))
                ->where('is_opted_in', false)
                ->pluck('contact_phone');

            if ($blocked->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'recipients' => 'Remove '.$blocked->count().' opted-out recipient(s) ('.$blocked->implode(', ').') before sending.',
                ]);
            }

            // Calculate cost and validate prepaid wallet balance
            $estimatedCostPaise = $this->walletService->estimateCost($recipients->count(), $category);
            $wallet = $this->walletService->getOrCreateWallet($org);

            if (! $wallet->hasSufficientBalance($estimatedCostPaise)) {
                $avail = '₹'.number_format($wallet->totalBalancePaise() / 100, 2);
                $req = '₹'.number_format($estimatedCostPaise / 100, 2);
                throw ValidationException::withMessages([
                    'wallet' => "Insufficient wallet balance (Available: {$avail}, Required: {$req}). Please recharge your wallet to dispatch this campaign.",
                ]);
            }

            if ($file) {
                try {
                    $media = Http::withToken($channel->access_token)->timeout(60)
                        ->attach('file', $file->getContent(), basename($file->getClientOriginalName()), ['Content-Type' => $file->getMimeType()])
                        ->post(MetaApi::base().'/'.$channel->phone_number_id.'/media', [
                            'messaging_product' => 'whatsapp',
                            'type' => $file->getMimeType(),
                        ]);
                } catch (ConnectionException $e) {
                    throw ValidationException::withMessages(['header_file' => 'Media upload could not connect to Meta. Please try again.']);
                }
                if (! $media->successful() || ! $media->json('id')) {
                    throw ValidationException::withMessages(['header_file' => $media->json('error.message') ?? 'Meta could not upload the attachment. Please try again.']);
                }
                $payload = app(TemplatePayload::class)->build($template, [
                    ...$data,
                    'header_media_id' => $media->json('id'),
                    'header_filename' => basename($file->getClientOriginalName()),
                ]);
            }

            [$campaigns, $dispatches] = DB::transaction(function () use ($org, $channel, $data, $payload, $recipients, $category, $maxAllowed, $limits) {
                // Serialize submissions in this workspace so batches reserve capacity atomically.
                Organization::whereKey($org->id)->lockForUpdate()->firstOrFail();
                $chunks = $recipients->values()->chunk($maxAllowed);
                $batchCount = $chunks->count();
                $times = app(CampaignLimits::class)->plan(
                    $chunks->map(fn ($chunk) => $chunk->count())->all(),
                    $limits['dailyLimit'],
                    $limits['dailyLimit'] ? app(CampaignLimits::class)->reservations($org->id) : [],
                );
                $campaigns = [];
                $dispatches = [];
                foreach ($chunks as $index => $chunk) {
                    $scheduledAt = Carbon::createFromTimestamp($times[$index], config('app.timezone'));
                    $batchCost = $this->walletService->estimateCost($chunk->count(), $category);
                    $name = ($data['campaign_name'] ?? null) ?: $data['template_name'];
                    $suffix = $batchCount > 1 ? ' ('.($index + 1).'/'.$batchCount.')' : '';
                    $campaign = BroadcastCampaign::create([
                        'organization_id' => $org->id, 'channel_id' => $channel->id,
                        'name' => Str::limit($name, 150 - strlen($suffix), '').$suffix,
                        'template_name' => $data['template_name'], 'template_language' => $data['template_language'],
                        'recipients_count' => $chunk->count(), 'success_count' => 0, 'failed_count' => 0,
                        'cost_paise' => $batchCost, 'category' => $category, 'is_paused' => false,
                        'max_contacts_limit' => $maxAllowed, 'scheduled_at' => $scheduledAt,
                        'status' => $scheduledAt->isFuture() ? 'scheduled' : 'queued',
                        'parameters' => $data['parameters'] ?? [],
                        'payload' => [...$payload, 'category' => $category, 'batch_index' => $index + 1, 'batch_count' => $batchCount, 'messaging_tier' => $limits['tier']],
                    ]);
                    $this->walletService->debit(
                        org: $org, amountPaise: $batchCost,
                        description: "Campaign dispatch: '{$campaign->name}' ({$chunk->count()} messages, {$category})",
                        referenceId: $campaign->id,
                        metadata: ['campaign_id' => $campaign->id, 'recipients_count' => $chunk->count(), 'category' => $category],
                    );
                    foreach ($chunk as $recipient) {
                        $recipientId = DB::table('campaign_recipients')->insertGetId([
                            'campaign_id' => $campaign->id, ...$recipient, 'status' => 'queued', 'created_at' => now(), 'updated_at' => now(),
                        ]);
                        $dispatches[] = ['id' => $recipientId, 'at' => $scheduledAt];
                    }
                    $campaigns[] = $campaign;
                }

                return [$campaigns, $dispatches];
            });

            @set_time_limit(300);
            foreach ($dispatches as $dispatch) {
                if (count($dispatches) <= 200 && ! $dispatch['at']->isFuture()) {
                    try {
                        SendCampaignRecipient::dispatchSync($dispatch['id']);
                    } catch (\Throwable $e) {
                        Log::error('Immediate dispatch error for recipient '.$dispatch['id'].': '.$e->getMessage());
                    }
                } else {
                    SendCampaignRecipient::enqueue($dispatch['id'], $dispatch['at']);
                }
            }
            foreach ($campaigns as $campaign) {
                $campaign->refresh();
            }
            $campaign = $campaigns[0];
            $count = count($campaigns);

            return response()->json([
                'success' => true,
                'message' => $count > 1 ? "Broadcast split automatically into {$count} campaigns. Scheduled batches will send when their reserved allowance becomes available." : 'Broadcast accepted for dispatch.',
                'campaign_id' => $campaign->id,
                'campaign_ids' => array_map(fn ($batch) => $batch->id, $campaigns),
                'campaigns_count' => $count,
                'campaigns' => array_map(fn ($batch) => ['id' => $batch->id, 'name' => $batch->name, 'recipients_count' => $batch->recipients_count, 'scheduled_at' => $batch->scheduled_at?->toIso8601String(), 'status' => $batch->status], $campaigns),
                'messaging_limits' => $limits,
                'cost_paise' => $estimatedCostPaise, 'cost_formatted' => '₹'.number_format($estimatedCostPaise / 100, 2),
                'success_count' => array_sum(array_map(fn ($batch) => (int) $batch->success_count, $campaigns)),
                'failed_count' => array_sum(array_map(fn ($batch) => (int) $batch->failed_count, $campaigns)),
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first() ?: $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            Log::error('Broadcast error: '.$e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Broadcast dispatch failed: '.$e->getMessage(),
            ], 500);
        }
    }

    public function pause(Request $request, string $id): JsonResponse
    {
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        if ($campaign->status === 'completed' || $campaign->status === 'cancelled') {
            abort(422, 'Cannot pause a completed or cancelled campaign.');
        }

        $campaign->update([
            'is_paused' => true,
            'status' => 'paused',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Campaign paused successfully.',
        ]);
    }

    public function resume(Request $request, string $id): JsonResponse
    {
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        if ($campaign->status !== 'paused' && ! $campaign->is_paused) {
            abort(422, 'Campaign is not paused.');
        }

        $campaign->update([
            'is_paused' => false,
            'status' => $campaign->scheduled_at?->isFuture() ? 'scheduled' : 'processing',
        ]);

        // Re-dispatch remaining queued recipients
        $queuedIds = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id)
            ->where('status', 'queued')
            ->pluck('id');

        foreach ($queuedIds as $rId) {
            SendCampaignRecipient::enqueue($rId, $campaign->scheduled_at);
        }

        return response()->json([
            'success' => true,
            'message' => "Campaign resumed. {$queuedIds->count()} queued messages are being processed.",
        ]);
    }

    public function sendNow(Request $request, string $id): JsonResponse
    {
        @set_time_limit(300);
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        if ($campaign->status === 'completed' || $campaign->status === 'cancelled') {
            abort(422, 'Campaign is already finished or cancelled.');
        }

        $campaign->update([
            'is_paused' => false,
            'status' => 'processing',
        ]);

        $queuedRecipients = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id)
            ->where('status', 'queued')
            ->take(250)
            ->get();

        $processed = 0;
        foreach ($queuedRecipients as $r) {
            try {
                SendCampaignRecipient::dispatchSync($r->id);
                $processed++;
            } catch (\Throwable $e) {
                Log::error("Direct dispatchSync error for recipient {$r->id}: ".$e->getMessage());
            }
        }

        $campaign->refresh();

        return response()->json([
            'success' => true,
            'message' => "Dispatched {$processed} queued messages immediately.",
            'campaign' => [
                'id' => $campaign->id,
                'status' => $campaign->status,
                'success_count' => $campaign->success_count,
                'failed_count' => $campaign->failed_count,
            ],
        ]);
    }

    public function cancel(Request $request, string $id): JsonResponse
    {
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        if ($campaign->status === 'completed' || $campaign->status === 'cancelled') {
            abort(422, 'Campaign is already finished or cancelled.');
        }

        return DB::transaction(function () use ($campaign, $org) {
            $cancelledCount = DB::table('campaign_recipients')
                ->where('campaign_id', $campaign->id)
                ->where('status', 'queued')
                ->update(['status' => 'cancelled', 'updated_at' => now()]);

            $campaign->update([
                'status' => 'cancelled',
                'is_paused' => false,
            ]);

            // Refund unsent messages back to wallet
            if ($cancelledCount > 0 && $campaign->cost_paise > 0 && $campaign->recipients_count > 0) {
                $ratePerMsg = (int) round($campaign->cost_paise / $campaign->recipients_count);
                $refundPaise = $cancelledCount * $ratePerMsg;

                $this->walletService->refund(
                    org: $org,
                    amountPaise: $refundPaise,
                    description: "Refund for {$cancelledCount} unsent messages from cancelled campaign '{$campaign->name}'",
                    referenceId: $campaign->id,
                    metadata: ['campaign_id' => $campaign->id, 'cancelled_count' => $cancelledCount]
                );
            }

            return response()->json([
                'success' => true,
                'message' => "Campaign cancelled. {$cancelledCount} unsent messages were cancelled and refunded to your wallet.",
                'cancelled_count' => $cancelledCount,
            ]);
        });
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        return DB::transaction(function () use ($campaign, $org) {
            // If campaign has pending/queued messages, refund them to user wallet before deletion
            if (in_array($campaign->status, ['queued', 'scheduled', 'processing', 'paused'])) {
                $cancelledCount = DB::table('campaign_recipients')
                    ->where('campaign_id', $campaign->id)
                    ->where('status', 'queued')
                    ->count();

                if ($cancelledCount > 0 && $campaign->cost_paise > 0 && $campaign->recipients_count > 0) {
                    $ratePerMsg = (int) round($campaign->cost_paise / $campaign->recipients_count);
                    $refundPaise = $cancelledCount * $ratePerMsg;

                    $this->walletService->refund(
                        org: $org,
                        amountPaise: $refundPaise,
                        description: "Refund for {$cancelledCount} unsent messages from deleted campaign '{$campaign->name}'",
                        referenceId: $campaign->id,
                        metadata: ['campaign_id' => $campaign->id, 'deleted' => true, 'cancelled_count' => $cancelledCount]
                    );
                }
            }

            // Delete campaign recipients
            DB::table('campaign_recipients')->where('campaign_id', $campaign->id)->delete();

            // Delete the campaign
            $campaign->delete();

            return response()->json([
                'success' => true,
                'message' => 'Campaign deleted successfully.',
            ]);
        });
    }

    public function analytics(Request $request, string $id): JsonResponse|Response
    {
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        // Process any pending webhooks immediately so latest delivery statuses appear
        $pendingWebhooks = WebhookInbox::where('organization_id', $org->id)
            ->where('status', 'pending')
            ->take(50)
            ->get();
        if ($pendingWebhooks->isNotEmpty()) {
            $webhookController = app(MetaWebhookController::class);
            foreach ($pendingWebhooks as $wh) {
                try {
                    $webhookController->process($wh->id);
                } catch (\Throwable $t) {
                    // ignore
                }
            }
        }

        $counts = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id)
            ->selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->pluck('count', 'status')
            ->toArray();

        $totalSelected = $campaign->recipients_count;
        $queued = (int) ($counts['queued'] ?? 0);
        $sent = (int) ($counts['sent'] ?? 0);
        $delivered = (int) ($counts['delivered'] ?? 0);
        $read = (int) ($counts['read'] ?? 0);
        $failed = (int) ($counts['failed'] ?? 0);
        $cancelled = (int) ($counts['cancelled'] ?? 0);

        $sentTotal = $sent + $delivered + $read;
        $deliveredTotal = $delivered + $read;
        $totalDispatched = $sentTotal + $failed;
        $deliveryRate = $totalDispatched > 0 ? round(($deliveredTotal / $totalDispatched) * 100, 1) : 0;
        $readRate = $deliveredTotal > 0 ? round(($read / $deliveredTotal) * 100, 1) : 0;

        // Group failure reasons
        $failureReasons = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id)
            ->where('status', 'failed')
            ->whereNotNull('error')
            ->selectRaw('error, COUNT(*) as count')
            ->groupBy('error')
            ->orderByDesc('count')
            ->take(20)
            ->get();

        // Count customer inbound replies
        $recipientPhones = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id)
            ->pluck('phone');

        $replies = Message::where('direction', 'inbound')
            ->where('created_at', '>=', $campaign->created_at)
            ->whereHas('conversation', fn ($q) => $q->where('organization_id', $org->id)->whereIn('contact_phone', $recipientPhones))
            ->count();

        $perMsgCost = $totalSelected > 0 ? ($campaign->cost_paise / $totalSelected) : 0;
        $billableCount = max(0, $totalSelected - $failed - $cancelled);
        $effectiveCostPaise = (int) round($perMsgCost * $billableCount);

        $campaignData = [
            'id' => $campaign->id,
            'name' => $campaign->name,
            'template_name' => $campaign->template_name,
            'template_language' => $campaign->template_language,
            'category' => $campaign->category,
            'cost_paise' => $effectiveCostPaise,
            'cost_formatted' => '₹'.number_format($effectiveCostPaise / 100, 2),
            'status' => $campaign->status,
            'is_paused' => (bool) $campaign->is_paused,
            'created_at' => $campaign->created_at->format('d M Y, h:i A'),
            'scheduled_at' => $campaign->scheduled_at?->format('d M Y, h:i A'),
        ];

        $metricsData = [
            'total_selected' => $totalSelected,
            'queued' => $queued,
            'sent' => $sent,
            'delivered' => $delivered,
            'read' => $read,
            'failed' => $failed,
            'cancelled' => $cancelled,
            'sent_total' => $sentTotal,
            'delivered_total' => $deliveredTotal,
            'replies' => $replies,
            'delivery_rate' => $deliveryRate,
            'read_rate' => $readRate,
            'failure_reasons' => $failureReasons,
        ];

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            $recipients = DB::table('campaign_recipients')
                ->where('campaign_id', $campaign->id)
                ->orderByDesc('updated_at')
                ->take(50)
                ->get();

            return response()->json([
                'campaign' => $campaignData,
                'metrics' => $metricsData,
                'recipients' => $recipients,
            ]);
        }

        $search = trim((string) $request->query('search', ''));
        $statusFilter = trim((string) $request->query('status', ''));
        $allowedStatuses = ['queued', 'sent', 'delivered', 'read', 'failed', 'cancelled'];
        if (! in_array($statusFilter, $allowedStatuses, true)) {
            $statusFilter = '';
        }

        $recipientsQuery = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id);

        if ($statusFilter !== '') {
            $recipientsQuery->where('status', $statusFilter);
        }

        if ($search !== '') {
            $recipientsQuery->where(function ($q) use ($search) {
                $q->where('phone', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhere('error', 'like', "%{$search}%");
            });
        }

        $recipients = $recipientsQuery
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn ($row) => [
                'id' => $row->id,
                'phone' => $row->phone,
                'name' => $row->name,
                'status' => $row->status,
                'error' => $row->error,
                'wamid' => $row->wamid,
                'updated_at' => $row->updated_at ? Carbon::parse($row->updated_at)->format('d M Y, h:i A') : null,
            ]);

        return Inertia::render('campaigns/analytics', [
            'campaign' => $campaignData,
            'metrics' => $metricsData,
            'recipients' => $recipients,
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
            ],
        ]);
    }

    public function export(Request $request, string $id)
    {
        $org = $this->resolveOrg($request);
        $campaign = BroadcastCampaign::where('organization_id', $org->id)->findOrFail($id);

        $rows = DB::table('campaign_recipients')
            ->where('campaign_id', $campaign->id)
            ->orderBy('id')
            ->get(['phone', 'name', 'status', 'error', 'wamid', 'updated_at']);

        $filename = 'campaign-'.Str::slug($campaign->name ?: $campaign->id).'-report.csv';

        return response()->streamDownload(function () use ($rows, $campaign) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Campaign', 'Phone', 'Name', 'Status', 'Error', 'WAMID', 'Updated At']);
            foreach ($rows as $row) {
                fputcsv($out, [
                    $campaign->name,
                    $row->phone,
                    $row->name ?? '',
                    $row->status,
                    $row->error ?? '',
                    $row->wamid ?? '',
                    $row->updated_at ?? '',
                ]);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
