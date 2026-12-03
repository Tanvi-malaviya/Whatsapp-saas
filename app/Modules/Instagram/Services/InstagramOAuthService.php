<?php

namespace App\Modules\Instagram\Services;

use App\Models\User;
use App\Modules\Foundation\Models\Organization;
use App\Modules\Instagram\Models\InstagramAccount;
use App\Modules\Instagram\Models\InstagramOAuthState;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class InstagramOAuthService
{
    public function __construct(
        protected InstagramApiService $apiService
    ) {}

    public function getRedirectUri(): string
    {
        return route('instagram.oauth.callback');
    }

    /**
     * Generate the authorization URL for customer popup
     */
    public function getAuthorizeUrl(Organization $org, User $user): string
    {
        $appId = InstagramApiService::appId();
        if (! $appId) {
            throw new \RuntimeException('Instagram App ID is not configured. Ask the administrator to set INSTAGRAM_APP_ID.');
        }

        // Generate random state tied to workspace & user, expires in 10 minutes
        $stateToken = Str::random(40);

        InstagramOAuthState::create([
            'state' => $stateToken,
            'organization_id' => $org->id,
            'user_id' => $user->id,
            'expires_at' => now()->addMinutes(10),
        ]);

        $configId = InstagramApiService::configId();

        if (! empty($configId)) {
            $query = [
                'client_id' => $appId,
                'redirect_uri' => $this->getRedirectUri(),
                'config_id' => $configId,
                'display' => 'popup',
                'override_default_response_type' => 'true',
                'auth_type' => 'rerequest',
                'response_type' => 'code',
                'state' => $stateToken,
            ];

            return 'https://www.facebook.com/' . InstagramApiService::graphVersion() . '/dialog/oauth?' . http_build_query($query);
        }

        $query = [
            'client_id' => $appId,
            'redirect_uri' => $this->getRedirectUri(),
            'response_type' => 'code',
            'scope' => 'instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments',
            'state' => $stateToken,
        ];

        return 'https://www.instagram.com/oauth/authorize?' . http_build_query($query);
    }

    /**
     * Handle callback code exchange from Instagram OAuth popup
     */
    public function handleCallback(string $code, string $state): array
    {
        // 1. Validate state
        $oauthState = InstagramOAuthState::where('state', $state)->first();
        if (! $oauthState || $oauthState->isExpired()) {
            return [
                'success' => false,
                'error' => 'Authentication session expired or invalid. Please try connecting again.',
            ];
        }

        $org = $oauthState->organization;
        $appId = InstagramApiService::appId();
        $appSecret = InstagramApiService::appSecret();

        if (! $appId || ! $appSecret) {
            return [
                'success' => false,
                'error' => 'Instagram App credentials are not configured on the server.',
            ];
        }

        try {
            if (InstagramApiService::isUnified()) {
                return $this->handleUnifiedCallback($code, $oauthState, $org, $appId, $appSecret);
            }

            // 2. Exchange authorization code for short-lived token
            $shortResponse = Http::asForm()
                ->timeout(20)
                ->post('https://api.instagram.com/oauth/access_token', [
                    'client_id' => $appId,
                    'client_secret' => $appSecret,
                    'grant_type' => 'authorization_code',
                    'redirect_uri' => $this->getRedirectUri(),
                    'code' => $code,
                ]);

            $shortData = $shortResponse->json();

            if (! $shortResponse->successful() || empty($shortData['access_token'])) {
                Log::error('Instagram OAuth short-lived token failed', ['response' => $shortData]);
                return [
                    'success' => false,
                    'error' => $shortData['error_message'] ?? 'Failed to exchange authorization code with Instagram.',
                ];
            }

            $shortToken = $shortData['access_token'];
            $igUserId = (string) ($shortData['user_id'] ?? '');

            // 3. Exchange for long-lived access token (~60 days)
            $longResponse = Http::timeout(20)->get('https://graph.instagram.com/access_token', [
                'grant_type' => 'ig_exchange_token',
                'client_secret' => $appSecret,
                'access_token' => $shortToken,
            ]);

            $longData = $longResponse->json();

            if (! $longResponse->successful() || empty($longData['access_token'])) {
                Log::error('Instagram OAuth long-lived token failed', ['response' => $longData]);
                return [
                    'success' => false,
                    'error' => 'Failed to obtain long-lived Instagram token.',
                ];
            }

            $longToken = $longData['access_token'];
            $expiresInSeconds = (int) ($longData['expires_in'] ?? 5184000); // 60 days default

            // 4. Fetch user profile (id, username, name, profile_picture_url)
            $profileResponse = Http::timeout(15)
                ->withToken($longToken)
                ->get('https://graph.instagram.com/' . InstagramApiService::graphVersion() . '/me', [
                    'fields' => 'id,username,name,profile_picture_url',
                ]);

            $profile = $profileResponse->json();
            $username = $profile['username'] ?? "ig_user_{$igUserId}";
            $name = $profile['name'] ?? $username;
            $profilePic = $profile['profile_picture_url'] ?? null;
            $finalIgId = (string) ($profile['id'] ?? $igUserId);

            // 5. Save or update InstagramAccount
            $account = InstagramAccount::updateOrCreate(
                [
                    'organization_id' => $org->id,
                    'ig_user_id' => $finalIgId,
                ],
                [
                    'username' => $username,
                    'name' => $name,
                    'profile_picture_url' => $profilePic,
                    'access_token' => $longToken,
                    'token_expires_at' => now()->addSeconds($expiresInSeconds),
                    'status' => 'active',
                    'connected_tools_enabled' => true,
                    'connected_at' => now(),
                    'last_error' => null,
                ]
            );

            // 6. Subscribe webhook fields
            $this->apiService->subscribeWebhooks($account);

            // 7. Invalidate used state
            $oauthState->delete();

            return [
                'success' => true,
                'account' => $account,
                'message' => "Successfully connected Instagram account @{$username}!",
            ];
        } catch (\Throwable $e) {
            Log::error('Instagram OAuth handleCallback exception: ' . $e->getMessage());

            return [
                'success' => false,
                'error' => 'Unexpected error during Instagram connection: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Handle Meta Unified Login (Facebook Login for Business + Config ID) callback
     */
    protected function handleUnifiedCallback(
        string $code,
        InstagramOAuthState $oauthState,
        Organization $org,
        string $appId,
        string $appSecret
    ): array {
        $version = InstagramApiService::graphVersion();
        $base = "https://graph.facebook.com/{$version}";

        // 1. Exchange code for Business Integration System User Access Token
        $tokenResponse = Http::timeout(20)->get("{$base}/oauth/access_token", [
            'client_id' => $appId,
            'client_secret' => $appSecret,
            'redirect_uri' => $this->getRedirectUri(),
            'code' => $code,
        ]);

        $tokenData = $tokenResponse->json();
        if (! $tokenResponse->successful() || empty($tokenData['access_token'])) {
            Log::error('Instagram Unified OAuth token failed', ['response' => $tokenData]);
            return [
                'success' => false,
                'error' => $tokenData['error']['message'] ?? 'Failed to exchange authorization code with Meta.',
            ];
        }

        $accessToken = $tokenData['access_token'];
        $igUserId = '';
        $profile = [];

        // 2. Discover shared Instagram Professional Account ID via debug_token granular_scopes
        $debugResponse = Http::timeout(15)->get("{$base}/debug_token", [
            'input_token' => $accessToken,
            'access_token' => "{$appId}|{$appSecret}",
        ]);
        $debugPayload = $debugResponse->json('data', []);
        $debugData = $debugPayload['granular_scopes'] ?? [];
        Log::info('Instagram Unified debug_token', ['data' => $debugPayload]);

        $businessIds = [];
        foreach ($debugData as $scopeItem) {
            $scopeName = $scopeItem['scope'] ?? '';
            $targets = $scopeItem['target_ids'] ?? [];
            if (str_starts_with($scopeName, 'instagram_') && ! empty($targets[0])) {
                $igUserId = (string) $targets[0];
                break;
            }
            if ($scopeName === 'business_management' && ! empty($targets)) {
                $businessIds = array_merge($businessIds, $targets);
            }
        }

        if ($igUserId) {
            $profileResponse = Http::timeout(15)
                ->withToken($accessToken)
                ->get("{$base}/{$igUserId}", [
                    'fields' => 'id,username,name,profile_picture_url',
                ]);
            $profile = $profileResponse->json() ?? [];
        }

        // Fallback A: check System User assigned_instagram_accounts (/me/assigned_instagram_accounts)
        $mePayload = [];
        $assignedErr = '';
        if (! $igUserId) {
            $meResponse = Http::timeout(15)
                ->withToken($accessToken)
                ->get("{$base}/me", ['fields' => 'id,name']);
            $mePayload = $meResponse->json() ?? [];
            $meId = $mePayload['id'] ?? null;

            $assignedRes = Http::timeout(15)
                ->withToken($accessToken)
                ->get("{$base}/me/assigned_instagram_accounts", [
                    'fields' => 'id,username',
                ]);
            $assignedErr = $assignedRes->json('error.message') ?? '';
            $firstAssigned = $assignedRes->json('data.0');
            if (! empty($firstAssigned['id'])) {
                $profile = $firstAssigned;
                $igUserId = (string) $profile['id'];
            }

            if (! $igUserId && $meId) {
                foreach (['assigned_instagram_accounts', 'instagram_accounts'] as $edge) {
                    $assignedByIdRes = Http::timeout(15)
                        ->withToken($accessToken)
                        ->get("{$base}/{$meId}/{$edge}", [
                            'fields' => 'id,username',
                        ]);
                    if (! $assignedErr) {
                        $assignedErr = $assignedByIdRes->json('error.message') ?? '';
                    }
                    $firstAssignedById = $assignedByIdRes->json('data.0');
                    if (! empty($firstAssignedById['id'])) {
                        $profile = $firstAssignedById;
                        $igUserId = (string) $profile['id'];
                        break;
                    }
                }
            }
        }

        // Fallback B: check linked Facebook Pages for instagram_business_account
        if (! $igUserId) {
            $pagesResponse = Http::timeout(15)
                ->withToken($accessToken)
                ->get("{$base}/me/accounts", [
                    'fields' => 'instagram_business_account{id,username,name,profile_picture_url}',
                ]);
            foreach ($pagesResponse->json('data', []) as $page) {
                if (! empty($page['instagram_business_account']['id'])) {
                    $profile = $page['instagram_business_account'];
                    $igUserId = (string) $profile['id'];
                    break;
                }
            }
        }

        // Fallback C: check Business Portfolio edges (/me/businesses + debug_token business_management target_ids)
        if (! $igUserId) {
            $bizResponse = Http::timeout(15)
                ->withToken($accessToken)
                ->get("{$base}/me/businesses", [
                    'fields' => 'id,name,instagram_accounts{id,username,profile_pic},owned_instagram_accounts{id,username,profile_pic},client_instagram_accounts{id,username,profile_pic}',
                ]);

            foreach ($bizResponse->json('data', []) as $biz) {
                $businessIds[] = $biz['id'] ?? null;
                $igList = array_merge(
                    $biz['instagram_accounts']['data'] ?? [],
                    $biz['owned_instagram_accounts']['data'] ?? [],
                    $biz['client_instagram_accounts']['data'] ?? []
                );
                if (! empty($igList[0]['id'])) {
                    $profile = $igList[0];
                    $profile['profile_picture_url'] = $profile['profile_pic'] ?? null;
                    $igUserId = (string) $profile['id'];
                    break;
                }
            }

            if (! $igUserId) {
                $candidateBizIds = array_values(array_unique(array_filter(array_merge($businessIds, [$mePayload['id'] ?? null]))));
                foreach ($candidateBizIds as $bizId) {
                    foreach (['instagram_accounts', 'owned_instagram_accounts', 'client_instagram_accounts'] as $edge) {
                        $edgeResponse = Http::timeout(15)
                            ->withToken($accessToken)
                            ->get("{$base}/{$bizId}/{$edge}", [
                                'fields' => 'id,username,profile_pic',
                            ]);
                        $firstIg = $edgeResponse->json('data.0');
                        if (! empty($firstIg['id'])) {
                            $profile = $firstIg;
                            $profile['profile_picture_url'] = $profile['profile_pic'] ?? null;
                            $igUserId = (string) $profile['id'];
                            break 2;
                        }
                    }
                }
            }
        }

        if (! $igUserId) {
            $scopeSummary = collect($debugData)->map(fn ($s) => ($s['scope'] ?? '?') . ':' . count($s['target_ids'] ?? []))->implode(', ');
            $meErr = $mePayload['error']['message'] ?? '';
            Log::warning('Instagram Unified Login: no IG account found', [
                'scopes' => $scopeSummary,
                'me' => $mePayload,
                'debug' => $debugPayload,
            ]);
            return [
                'success' => false,
                'error' => 'No Instagram Professional account was selected or shared during login. [Debug: scopes=(' . ($scopeSummary ?: 'none') . '), me_id=' . ($mePayload['id'] ?? 'none') . ($meErr ? ', me_err=' . $meErr : '') . ($assignedErr ? ', assigned_err=' . $assignedErr : '') . ']',
            ];
        }

        $username = $profile['username'] ?? "ig_user_{$igUserId}";
        $name = $profile['name'] ?? $username;
        $profilePic = $profile['profile_picture_url'] ?? null;

        $account = InstagramAccount::updateOrCreate(
            [
                'organization_id' => $org->id,
                'ig_user_id' => $igUserId,
            ],
            [
                'username' => $username,
                'name' => $name,
                'profile_picture_url' => $profilePic,
                'access_token' => $accessToken,
                'token_expires_at' => null, // System User Access Token
                'status' => 'active',
                'connected_tools_enabled' => true,
                'connected_at' => now(),
                'last_error' => null,
                'metadata' => ['auth_mode' => 'unified'],
            ]
        );

        $this->apiService->subscribeWebhooks($account);
        $oauthState->delete();

        return [
            'success' => true,
            'account' => $account,
            'message' => "Successfully connected Instagram account @{$username}!",
        ];
    }
}
