<?php

namespace App\Modules\Instagram\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Modules\Foundation\Models\Organization;
use App\Modules\Instagram\Models\InstagramAccount;
use App\Modules\Instagram\Services\InstagramApiService;
use App\Modules\Instagram\Services\InstagramOAuthService;
use App\Shared\TenantContext;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InstagramAccountController extends Controller
{
    public function __construct(
        protected InstagramOAuthService $oauthService,
        protected InstagramApiService $apiService
    ) {}

    private function org(): Organization
    {
        return TenantContext::get() ?? abort(403, 'Select an authorized workspace.');
    }

    /**
     * Instagram channels index page
     */
    public function index(Request $request): Response
    {
        $org = $this->org();

        $accounts = InstagramAccount::where('organization_id', $org->id)
            ->latest()
            ->get()
            ->map(fn ($acc) => [
                'id' => $acc->id,
                'ig_user_id' => $acc->ig_user_id,
                'username' => $acc->username,
                'name' => $acc->name,
                'profile_picture_url' => $acc->profile_picture_url,
                'status' => $acc->status,
                'is_default' => $acc->is_default,
                'connected_tools_enabled' => $acc->connected_tools_enabled,
                'token_expires_at' => $acc->token_expires_at?->format('d M Y, h:i A'),
                'days_until_token_expiry' => $acc->daysUntilTokenExpiry(),
                'is_expiring_soon' => $acc->isTokenExpiringSoon(),
                'last_webhook_at' => $acc->last_webhook_at ? $acc->last_webhook_at->timezone('Asia/Kolkata')->format('d M Y, h:i A') : 'None yet',
                'connected_at' => $acc->connected_at ? $acc->connected_at->timezone('Asia/Kolkata')->format('d M Y') : 'Recently',
                'last_error' => $acc->last_error,
            ]);

        $appId = InstagramApiService::appId();
        $isConfigured = ! empty($appId) && ! empty(InstagramApiService::appSecret());

        return Inertia::render('instagram/channels', [
            'accounts' => $accounts,
            'isConfigured' => $isConfigured,
            'appId' => $appId,
            'configId' => InstagramApiService::configId(),
            'appSecretConfigured' => ! empty(InstagramApiService::appSecret()),
            'redirectUri' => route('instagram.oauth.callback'),
            'webhookUrl' => url('/webhooks/instagram'),
            'verifyToken' => PlatformSetting::read('instagram_verify_token') ?: config('services.instagram.verify_token', 'sathwara_ig_verify_token'),
        ]);
    }

    /**
     * Start OAuth connection: returns popup authorize URL
     */
    public function connect(Request $request)
    {
        $org = $this->org();
        $user = $request->user();

        try {
            $authorizeUrl = $this->oauthService->getAuthorizeUrl($org, $user);

            return response()->json([
                'success' => true,
                'authorize_url' => $authorizeUrl,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * OAuth callback handler
     */
    public function callback(Request $request)
    {
        $error = $request->query('error_description') ?: $request->query('error');
        $code = (string) $request->query('code');
        $state = (string) $request->query('state');

        if ($error || ! $code || ! $state) {
            $errorMsg = $error ?: 'Instagram authorization was cancelled or declined.';
            return response()->view('instagram-connected', [
                'success' => false,
                'error' => $errorMsg,
            ]);
        }

        $result = $this->oauthService->handleCallback($code, $state);

        return response()->view('instagram-connected', [
            'success' => $result['success'],
            'message' => $result['message'] ?? null,
            'error' => $result['error'] ?? null,
            'account' => $result['account'] ?? null,
        ]);
    }

    /**
     * Send test direct message to an Instagram username/ID
     */
    public function testMessage(Request $request, string $id)
    {
        $org = $this->org();
        $account = InstagramAccount::where('organization_id', $org->id)->findOrFail($id);

        $validated = $request->validate([
            'recipient_id' => 'required|string',
            'message' => 'nullable|string|max:500',
        ]);

        $text = $validated['message'] ?: 'Hello from WhatsApp Buddy (WAB) Instagram Reply Bot! Test connection successful.';

        $result = $this->apiService->sendDirectMessage($account, $validated['recipient_id'], $text);

        if (! $result['success']) {
            return back()->withErrors(['test' => $result['error'] ?? 'Failed to send test message. Check your permissions and token.']);
        }

        return back()->with('success', 'Test message sent successfully to recipient!');
    }

    /**
     * Toggle bot active / paused state
     */
    public function toggleBot(string $id)
    {
        $org = $this->org();
        $account = InstagramAccount::where('organization_id', $org->id)->findOrFail($id);

        $newStatus = $account->status === 'paused' ? 'active' : 'paused';
        $account->update(['status' => $newStatus]);

        return back()->with('success', 'Bot status updated to ' . ucfirst($newStatus) . '.');
    }

    /**
     * Disconnect Instagram account
     */
    public function destroy(string $id)
    {
        $org = $this->org();
        $account = InstagramAccount::where('organization_id', $org->id)->findOrFail($id);

        $username = $account->username;
        $account->delete();

        return back()->with('success', "Instagram account @{$username} has been disconnected.");
    }

    /**
     * Update Meta / Instagram App API credentials
     */
    public function updateSettings(Request $request)
    {
        $validated = $request->validate([
            'instagram_app_id' => 'required|string|max:100',
            'instagram_app_secret' => 'nullable|string|max:100',
            'instagram_config_id' => 'nullable|string|max:100',
            'instagram_verify_token' => 'nullable|string|max:100',
        ]);

        \App\Models\PlatformSetting::write('instagram_app_id', trim($validated['instagram_app_id']));

        if (array_key_exists('instagram_config_id', $validated)) {
            \App\Models\PlatformSetting::write('instagram_config_id', trim((string) ($validated['instagram_config_id'] ?? '')));
        }

        if (! empty($validated['instagram_app_secret'])) {
            \App\Models\PlatformSetting::write('instagram_app_secret', trim($validated['instagram_app_secret']));
        }

        if (! empty($validated['instagram_verify_token'])) {
            \App\Models\PlatformSetting::write('instagram_verify_token', trim($validated['instagram_verify_token']));
        }

        return back()->with('success', 'Meta Instagram App settings saved successfully.');
    }
}
