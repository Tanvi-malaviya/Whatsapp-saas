<?php

namespace App\Modules\Bot\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\KnowledgeDocument;
use App\Modules\Bot\Models\BotRule;
use App\Modules\Foundation\Models\Organization;
use App\Modules\MetaConnection\Models\WhatsAppChannel;
use App\Services\AiAgentService;
use App\Shared\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AutomationController extends Controller
{
    private function resolveOrg(Request $request): Organization
    {
        $org = TenantContext::get();
        if ($org) {
            return $org;
        }

        $orgId = TenantContext::id()
            ?? $request->user()?->current_organization_id
            ?? $request->user()?->organizations()->first()?->id;

        $org = Organization::findOrFail($orgId);
        TenantContext::set($org);

        return $org;
    }

    public function responder(Request $request)
    {
        $org = $this->resolveOrg($request);
        $rules = BotRule::where('organization_id', $org->id)->orderBy('priority')->get()->map(fn ($r) => ['id' => $r->id, 'keyword' => $r->keywords, 'matchType' => $r->match_type, 'reply' => $r->reply_text, 'enabled' => $r->is_enabled]);
        $settings = $org->metadata['auto_responder'] ?? [];

        return Inertia::render('bot/auto-responder', [
            'settings' => $settings,
            'initialRules' => $rules,
            'hasSavedData' => ! empty($settings) || $rules->isNotEmpty(),
        ]);
    }
    public function saveResponder(Request $request)
    {
        $data = $request->validate([
            'welcome_enabled' => 'required|boolean', 'welcome_message' => 'nullable|string|max:4000',
            'away_enabled' => 'required|boolean', 'away_message' => 'nullable|string|max:4000',
            'opens_at' => 'required|date_format:H:i', 'closes_at' => 'required|date_format:H:i|after:opens_at',
            'business_days' => 'required|array|min:1', 'business_days.*' => 'integer|between:1,7',
            'rules' => 'required|array|max:100', 'rules.*.keyword' => 'required|string|max:500',
            'rules.*.matchType' => 'required|in:exact,contains,starts_with', 'rules.*.reply' => 'required|string|max:4000', 'rules.*.enabled' => 'required|boolean',
        ]);
        DB::transaction(function () use ($data) {
            $org = TenantContext::get()->newQuery()->whereKey(TenantContext::id())->lockForUpdate()->firstOrFail();
            $rules = $data['rules']; unset($data['rules']); $meta = $org->metadata ?? []; $meta['auto_responder'] = $data; $org->update(['metadata' => $meta]);
            BotRule::where('organization_id', $org->id)->delete();
            foreach ($rules as $i => $rule) { BotRule::create(['organization_id' => $org->id, 'keywords' => $rule['keyword'], 'match_type' => $rule['matchType'], 'reply_text' => $rule['reply'], 'is_enabled' => $rule['enabled'], 'priority' => $i]); }
        });
        return response()->json(['success' => true]);
    }
    public function clearResponder()
    {
        DB::transaction(function () {
            $org = TenantContext::get()->newQuery()->whereKey(TenantContext::id())->lockForUpdate()->firstOrFail();
            $meta = $org->metadata ?? [];
            unset($meta['auto_responder']);
            $org->update(['metadata' => $meta]);
            BotRule::where('organization_id', $org->id)->delete();
        });

        return response()->json(['success' => true]);
    }

    public function agent(Request $request)
    {
        $org = $this->resolveOrg($request);
        $channels = WhatsAppChannel::where('organization_id', $org->id)
            ->orderByDesc('is_default')
            ->get(['id', 'name', 'phone_number', 'is_default']);

        $selectedChannelId = (string) ($request->query('channel_id') ?: ($channels->first()?->id ?? ''));
        $selectedChannel = $channels->firstWhere('id', $selectedChannelId);
        $channelSettings = $selectedChannelId ? ($org->metadata['ai_agent_channels'][$selectedChannelId] ?? null) : null;
        $settings = $channelSettings ?? (($selectedChannel?->is_default || empty($org->metadata['ai_agent_channels'])) ? ($org->metadata['ai_agent'] ?? []) : []);
        $docs = $this->documents();

        return Inertia::render('bot/ai-agent', [
            'settings' => $settings,
            'providerReady' => (bool) app(AiAgentService::class)->defaultKey(),
            'initialDocs' => $docs,
            'hasSavedData' => ! empty($settings) || $docs->isNotEmpty(),
            'channels' => $channels,
            'selectedChannelId' => $selectedChannelId,
        ]);
    }

    public function clearAgent(Request $request)
    {
        $channelId = (string) $request->input('channel_id', '');
        DB::transaction(function () use ($channelId) {
            $org = TenantContext::get()->newQuery()->whereKey(TenantContext::id())->lockForUpdate()->firstOrFail();
            $meta = $org->metadata ?? [];
            if ($channelId !== '' && isset($meta['ai_agent_channels'][$channelId])) {
                unset($meta['ai_agent_channels'][$channelId]);
            } else {
                unset($meta['ai_agent']);
            }
            $org->update(['metadata' => $meta]);
            if ($channelId === '') {
                KnowledgeDocument::where('organization_id', $org->id)->delete();
            }
        });

        return response()->json(['success' => true]);
    }
    private function documents()
    {
        return KnowledgeDocument::where('organization_id', TenantContext::id())->latest()->get()->map(fn ($d) => ['id' => $d->id, 'name' => $d->name, 'size' => round($d->size / 1024).' KB', 'status' => 'Indexed']);
    }
    public function saveAgent(Request $request, AiAgentService $ai)
    {
        $data = $request->validate([
            'channel_id' => 'nullable|string|max:100',
            'enabled' => 'required|boolean',
            'provider' => 'nullable|string|in:openai,anthropic,gemini,groq',
            'api_key' => 'nullable|string|max:1000',
            'model' => 'required|string|max:100',
            'language' => 'required|in:multilingual,en,gu,hi',
            'system_prompt' => 'required|string|max:12000',
            'temperature' => 'required|numeric|between:0,2'
        ]);

        $channelId = (string) ($data['channel_id'] ?? '');
        unset($data['channel_id']);

        $verification = $ai->verifyKey($data['provider'] ?? 'openai', $data['api_key'] ?? null, $data['model']);
        $data['key_verified'] = $verification['verified'];
        $data['key_status'] = $verification['message'];

        $org = $this->resolveOrg($request);
        $meta = $org->metadata ?? [];
        if ($channelId !== '') {
            $meta['ai_agent_channels'] = $meta['ai_agent_channels'] ?? [];
            $meta['ai_agent_channels'][$channelId] = $data;

            $isDefaultChannel = WhatsAppChannel::where('organization_id', $org->id)
                ->where('id', $channelId)
                ->value('is_default');
            if ($isDefaultChannel || empty($meta['ai_agent'])) {
                $meta['ai_agent'] = $data;
            }
        } else {
            $meta['ai_agent'] = $data;
        }
        $org->update(['metadata' => $meta]);

        return response()->json([
            'success' => true,
            'verified' => $verification['verified'],
            'message' => $verification['message'],
        ]);
    }
    public function upload(Request $request, AiAgentService $ai)
    {
        $data = $request->validate([
            'channel_id' => 'nullable|string|max:100',
            'files' => 'required|array|max:5',
            'files.*' => 'required|file|mimes:txt,md,csv,json,pdf,doc,docx|max:4096',
        ]);
        $org = $this->resolveOrg($request);
        abort_if(KnowledgeDocument::where('organization_id', $org->id)->count() + count($data['files']) > 30, 422, 'A workspace can store up to 30 knowledge documents.');

        $channelId = (string) ($data['channel_id'] ?? '');
        $settings = ($channelId !== '' ? ($org->metadata['ai_agent_channels'][$channelId] ?? null) : null)
            ?? ($org->metadata['ai_agent'] ?? []);
        $provider = $settings['provider'] ?? 'openai';
        $apiKey = $settings['api_key'] ?? null;
        $model = $settings['model'] ?? null;

        foreach ($data['files'] as $file) {
            $ext = strtolower($file->getClientOriginalExtension());
            $text = '';
            if (in_array($ext, ['txt', 'md', 'csv', 'json'])) {
                $text = $file->getContent();
            } elseif ($ext === 'docx' && class_exists(\ZipArchive::class)) {
                $zip = new \ZipArchive();
                if ($zip->open($file->getRealPath()) === true) {
                    $xml = $zip->getFromName('word/document.xml');
                    $zip->close();
                    if ($xml) {
                        $text = trim(preg_replace('/\s+/', ' ', strip_tags(str_replace('<', ' <', $xml))));
                    }
                }
            } else {
                $text = $ai->extractPdfText(
                    $file->getMimeType() ?: 'application/pdf',
                    base64_encode($file->getContent()),
                    $provider,
                    $apiKey,
                    $model
                );
            }
            abort_unless(trim($text) !== '', 422, 'The document contains no readable text.');
            KnowledgeDocument::create(['organization_id' => TenantContext::id(), 'name' => basename($file->getClientOriginalName()), 'size' => $file->getSize(), 'content' => mb_substr($text, 0, 200000)]);
        }
        return response()->json(['success' => true, 'docs' => $this->documents()]);
    }
    public function deleteDocument(string $id)
    {
        KnowledgeDocument::findOrFail($id)->delete(); return response()->json(['success' => true]);
    }
    public function test(Request $request, AiAgentService $ai)
    {
        $data = $request->validate([
            'channel_id' => 'nullable|string|max:100',
            'question' => 'required|string|max:4000',
            'history' => 'nullable|array|max:8',
            'history.*.sender' => 'required|in:user,ai',
            'history.*.text' => 'required|string|max:4000',
        ]);
        $org = $this->resolveOrg($request);

        return response()->json([
            'success' => true,
            'reply' => $ai->answer($org, $data['question'], $data['history'] ?? [], $data['channel_id'] ?? null),
        ]);
    }
}
