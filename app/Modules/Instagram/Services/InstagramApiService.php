<?php

namespace App\Modules\Instagram\Services;

use App\Models\PlatformSetting;
use App\Modules\Instagram\Models\InstagramAccount;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class InstagramApiService
{
    public static function graphVersion(): string
    {
        return config('services.instagram.graph_version', 'v23.0');
    }

    public static function appId(): string
    {
        return (string) (PlatformSetting::read('instagram_app_id')
            ?: config('services.instagram.app_id')
            ?: config('release.meta.app_id')
            ?: '');
    }

    public static function appSecret(): string
    {
        return (string) (PlatformSetting::read('instagram_app_secret')
            ?: config('services.instagram.app_secret')
            ?: config('release.meta.app_secret')
            ?: '');
    }

    public static function configId(): string
    {
        return (string) (PlatformSetting::read('instagram_config_id')
            ?: config('services.instagram.config_id')
            ?: '');
    }

    public static function isUnified(?InstagramAccount $account = null): bool
    {
        if ($account) {
            return ($account->metadata['auth_mode'] ?? '') === 'unified';
        }

        return ! empty(self::configId());
    }

    public static function graphBaseUrl(?InstagramAccount $account = null): string
    {
        $host = self::isUnified($account) ? 'https://graph.facebook.com' : 'https://graph.instagram.com';

        return $host . '/' . self::graphVersion();
    }

    /**
     * Send direct message to an Instagram user (by IGSID or Comment ID for Comment-to-DM)
     */
    public function sendDirectMessage(
        InstagramAccount $account,
        ?string $recipientIgsid = null,
        string|array $message = '',
        ?string $tag = null,
        ?string $commentId = null
    ): array {
        $base = self::graphBaseUrl($account);
        $endpoint = self::isUnified($account)
            ? "{$base}/{$account->ig_user_id}/messages"
            : "{$base}/me/messages";

        $recipient = [];
        if ($commentId) {
            $recipient['comment_id'] = $commentId;
        } elseif ($recipientIgsid) {
            $recipient['id'] = $recipientIgsid;
        } else {
            throw new \InvalidArgumentException('Either recipientIgsid or commentId is required.');
        }

        $payload = [
            'recipient' => $recipient,
        ];

        if (is_array($message)) {
            $payload['message'] = $message;
        } else {
            $payload['message'] = ['text' => (string) $message];
        }

        if ($tag) {
            $payload['messaging_type'] = 'MESSAGE_TAG';
            $payload['tag'] = $tag; // e.g. 'HUMAN_AGENT'
        }

        try {
            $response = Http::withToken($account->access_token)
                ->timeout(15)
                ->post($endpoint, $payload);

            $data = $response->json();

            if (! $response->successful()) {
                Log::error('Instagram API sendDirectMessage failed', [
                    'account_id' => $account->id,
                    'status' => $response->status(),
                    'error' => $data,
                ]);

                // Track error on account
                $errorMsg = $data['error']['message'] ?? 'Direct message sending failed';
                $account->update(['last_error' => $errorMsg]);

                // If token is invalid or permissions revoked
                if (isset($data['error']['code']) && in_array($data['error']['code'], [190, 100])) {
                    $account->update(['status' => 'reconnect_needed']);
                }

                return ['success' => false, 'error' => $errorMsg, 'data' => $data];
            }

            return ['success' => true, 'message_id' => $data['message_id'] ?? null, 'data' => $data];
        } catch (\Throwable $e) {
            Log::error('Instagram API sendDirectMessage exception: ' . $e->getMessage());
            $account->update(['last_error' => $e->getMessage()]);

            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Send public reply to a comment on a post/reel
     */
    public function sendCommentReply(InstagramAccount $account, string $commentId, string $text): array
    {
        $endpoint = self::graphBaseUrl($account) . "/{$commentId}/replies";

        try {
            $response = Http::withToken($account->access_token)
                ->timeout(15)
                ->post($endpoint, [
                    'message' => $text,
                ]);

            $data = $response->json();

            if (! $response->successful()) {
                Log::error('Instagram API sendCommentReply failed', [
                    'account_id' => $account->id,
                    'comment_id' => $commentId,
                    'error' => $data,
                ]);

                return ['success' => false, 'error' => $data['error']['message'] ?? 'Failed to reply to comment'];
            }

            return ['success' => true, 'id' => $data['id'] ?? null];
        } catch (\Throwable $e) {
            Log::error('Instagram API sendCommentReply exception: ' . $e->getMessage());
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Subscribe account to webhook fields
     */
    public function subscribeWebhooks(InstagramAccount $account): bool
    {
        $endpoint = self::graphBaseUrl($account) . "/{$account->ig_user_id}/subscribed_apps";

        try {
            $response = Http::withToken($account->access_token)
                ->timeout(15)
                ->post($endpoint, [
                    'subscribed_fields' => 'messages,messaging_postbacks,messaging_optins,messaging_referral,messaging_seen,message_reactions,comments',
                ]);

            return $response->successful();
        } catch (\Throwable $e) {
            Log::warning("Instagram subscribeWebhooks failed for account {$account->id}: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Refresh 60-day long-lived access token
     */
    public function refreshLongLivedToken(InstagramAccount $account): bool
    {
        // Unified Login uses System User Access Tokens which do not expire every 60 days
        if (self::isUnified($account)) {
            return true;
        }

        $endpoint = 'https://graph.instagram.com/refresh_access_token';

        try {
            $response = Http::timeout(20)->get($endpoint, [
                'grant_type' => 'ig_refresh_token',
                'access_token' => $account->access_token,
            ]);

            $data = $response->json();

            if ($response->successful() && ! empty($data['access_token'])) {
                $expiresInSeconds = (int) ($data['expires_in'] ?? 5184000); // ~60 days
                $account->update([
                    'access_token' => $data['access_token'],
                    'token_expires_at' => now()->addSeconds($expiresInSeconds),
                    'status' => 'active',
                    'last_error' => null,
                ]);

                return true;
            }

            Log::error("Failed to refresh Instagram token for account {$account->id}", ['response' => $data]);
            $account->update(['status' => 'reconnect_needed', 'last_error' => 'Token refresh failed']);

            return false;
        } catch (\Throwable $e) {
            Log::error("Instagram refreshLongLivedToken exception for account {$account->id}: " . $e->getMessage());
            $account->update(['status' => 'reconnect_needed', 'last_error' => $e->getMessage()]);

            return false;
        }
    }
}
