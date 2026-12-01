<?php

namespace App\Console\Commands;

use App\Modules\Instagram\Models\InstagramAccount;
use App\Modules\Instagram\Services\InstagramApiService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class RefreshInstagramTokensCommand extends Command
{
    protected $signature = 'instagram:refresh-tokens {--days=7 : Refresh tokens expiring within this many days}';

    protected $description = 'Refresh 60-day Instagram long-lived tokens nearing expiration';

    public function handle(InstagramApiService $apiService): int
    {
        $days = (int) $this->option('days');
        $this->info("Scanning Instagram accounts with tokens expiring within {$days} days...");

        $accounts = InstagramAccount::where('status', 'active')
            ->whereNotNull('token_expires_at')
            ->where('token_expires_at', '<=', now()->addDays($days))
            ->get();

        if ($accounts->isEmpty()) {
            $this->info('No accounts need token refresh at this time.');
            return self::SUCCESS;
        }

        $successCount = 0;
        $failCount = 0;

        foreach ($accounts as $account) {
            $this->line("Refreshing token for @{$account->username} (expires {$account->token_expires_at->toFormattedDateString()})...");

            $refreshed = $apiService->refreshLongLivedToken($account);

            if ($refreshed) {
                $this->info("✓ Successfully refreshed token for @{$account->username}. New expiry: {$account->fresh()->token_expires_at->toFormattedDateString()}");
                $successCount++;
            } else {
                $this->error("✕ Failed to refresh token for @{$account->username}. Account marked as reconnect_needed.");
                $failCount++;
            }
        }

        $this->info("Token refresh completed: {$successCount} refreshed, {$failCount} failed.");

        return self::SUCCESS;
    }
}
