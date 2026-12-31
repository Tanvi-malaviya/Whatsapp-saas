<?php

namespace App\Services;

use App\Models\SystemErrorLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ErrorLogService
{
    public static function capture(\Throwable $e, ?Request $request = null, ?int $statusCode = null): void
    {
        try {
            if (! Schema::hasTable('system_error_logs')) {
                return;
            }

            $code = $statusCode;
            if ($code === null) {
                if ($e instanceof HttpExceptionInterface) {
                    $code = $e->getStatusCode();
                } elseif ($e instanceof ValidationException) {
                    $code = 422;
                } else {
                    $code = 500;
                }
            }

            // Skip normal auth redirects
            if ($code < 400) {
                return;
            }

            $message = trim($e->getMessage());
            if ($e instanceof ValidationException) {
                $validationMsg = collect($e->errors())->flatten()->implode(' ');
                $message = $validationMsg ?: ($message ?: 'Validation failed');
            }
            if ($message === '') {
                $message = class_basename($e) . " (HTTP {$code})";
            }

            $severity = self::classifySeverity($code, $e);
            $errorType = self::classifyType($code, $e);
            [$fixAction, $fixLabel] = self::detectFixAction($message, get_class($e));

            $url = $request ? mb_substr($request->fullUrl(), 0, 500) : null;
            $method = $request ? mb_substr($request->method(), 0, 12) : null;
            $shortMsg = mb_substr($message, 0, 2000);

            $existing = SystemErrorLog::where('is_resolved', false)
                ->where('status_code', $code)
                ->where('error_type', $errorType)
                ->where('message', $shortMsg)
                ->where('url', $url)
                ->first();

            if ($existing) {
                $existing->increment('occurrences');
                $existing->update(['last_seen_at' => now()]);
                return;
            }

            SystemErrorLog::create([
                'severity' => $severity,
                'status_code' => $code,
                'error_type' => $errorType,
                'message' => $shortMsg,
                'exception_class' => get_class($e),
                'file' => mb_substr($e->getFile(), 0, 255),
                'line' => $e->getLine(),
                'url' => $url,
                'method' => $method,
                'user_id' => $request?->user()?->id,
                'organization_id' => $request?->user()?->current_organization_id,
                'fix_action' => $fixAction,
                'fix_label' => $fixLabel,
                'is_resolved' => false,
                'occurrences' => 1,
                'last_seen_at' => now(),
            ]);
        } catch (\Throwable) {
            // Never let error logging throw a secondary exception
        }
    }

    public static function classifySeverity(int $statusCode, \Throwable $e): string
    {
        if ($statusCode === 503 && str_contains($e->getFile(), 'PreventRequestsDuringMaintenance')) {
            return 'Small';
        }

        if ($statusCode >= 500) {
            return 'High';
        }

        if (in_array($statusCode, [400, 403, 404, 422, 429], true)) {
            return 'Normal';
        }

        if ($e instanceof HttpExceptionInterface) {
            return 'Small';
        }

        return 'High';
    }

    public static function classifyType(int $statusCode, \Throwable $e): string
    {
        if ($e instanceof ValidationException || $statusCode === 422) {
            return 'Validation Error (422)';
        }

        return match ($statusCode) {
            400 => 'Bad Request (400)',
            401 => 'Unauthorized (401)',
            403 => 'Forbidden (403)',
            404 => 'Not Found (404)',
            419 => 'Session / CSRF Expired (419)',
            429 => 'Rate Limit (429)',
            500, 502, 503 => 'Server Error (' . $statusCode . ')',
            default => class_basename($e),
        };
    }

    /**
     * @return array{0: string|null, 1: string|null}
     */
    public static function detectFixAction(string $message, string $exceptionClass): array
    {
        $lower = mb_strtolower($message);

        if (str_contains($lower, 'service unavailable') || str_contains($lower, 'maintenance')) {
            return ['exit_maintenance', 'Exit Maintenance Mode'];
        }

        if (str_contains($lower, 'vite manifest') || str_contains($lower, 'view') || str_contains($lower, 'route') || str_contains($lower, 'cache')) {
            return ['clear_cache', 'Clear App Cache'];
        }

        if (str_contains($lower, 'retired') || str_contains($lower, 'claude') || str_contains($lower, 'gemini-2') || str_contains($lower, 'gpt-4')) {
            return ['upgrade_ai_models', 'Upgrade Retired AI Models'];
        }

        if (str_contains($lower, 'webhook')) {
            return ['retry_webhooks', 'Retry Failed Webhooks'];
        }

        if (str_contains($lower, 'queue') || str_contains($lower, 'job') || str_contains($lower, 'connectionexception') || str_contains($lower, 'timed out')) {
            return ['retry_jobs', 'Retry Failed Jobs'];
        }

        if (str_contains($exceptionClass, 'QueryException') || str_contains($lower, 'no such table') || str_contains($lower, "doesn't exist")) {
            return ['run_migrations', 'Run Pending Migrations'];
        }

        return [null, null];
    }

    public static function applyFix(string $action): string
    {
        return match ($action) {
            'exit_maintenance' => self::fixExitMaintenance(),
            'clear_cache' => self::fixClearCache(),
            'upgrade_ai_models' => self::fixUpgradeAiModels(),
            'retry_webhooks' => self::fixRetryWebhooks(),
            'retry_jobs' => self::fixRetryJobs(),
            'run_migrations' => self::fixRunMigrations(),
            default => 'No automated fix available for this action.',
        };
    }

    private static function fixExitMaintenance(): string
    {
        Artisan::call('up');
        SystemErrorLog::where('status_code', 503)->update([
            'is_resolved' => true,
            'resolved_at' => now(),
        ]);

        return 'Application brought out of maintenance mode (php artisan up) and 503 logs resolved.';
    }

    private static function fixClearCache(): string
    {
        Artisan::call('optimize:clear');
        return 'Cleared application, route, config, and view caches.';
    }

    private static function fixUpgradeAiModels(): string
    {
        $aiService = app(AiAgentService::class);
        $updated = 0;

        foreach (\App\Modules\Foundation\Models\Organization::all() as $org) {
            $meta = $org->metadata ?? [];
            $changed = false;

            if (! empty($meta['ai_agent']['model'])) {
                $newModel = $aiService->normalizeModel($meta['ai_agent']['provider'] ?? 'openai', $meta['ai_agent']['model']);
                if ($newModel !== $meta['ai_agent']['model']) {
                    $meta['ai_agent']['model'] = $newModel;
                    $changed = true;
                }
            }

            if (! empty($meta['ai_agent_channels']) && is_array($meta['ai_agent_channels'])) {
                foreach ($meta['ai_agent_channels'] as $chId => $cfg) {
                    if (! empty($cfg['model'])) {
                        $newModel = $aiService->normalizeModel($cfg['provider'] ?? 'openai', $cfg['model']);
                        if ($newModel !== $cfg['model']) {
                            $meta['ai_agent_channels'][$chId]['model'] = $newModel;
                            $changed = true;
                        }
                    }
                }
            }

            if ($changed) {
                $org->update(['metadata' => $meta]);
                $updated++;
            }
        }

        return "Upgraded retired AI model configurations across {$updated} workspace(s).";
    }

    private static function fixRetryWebhooks(): string
    {
        $failed = \App\Modules\Messaging\Models\WebhookInbox::where('status', 'failed')->take(50)->get();
        $retried = 0;
        $controller = app(\App\Modules\MetaConnection\Http\Controllers\MetaWebhookController::class);

        foreach ($failed as $wh) {
            $wh->update(['status' => 'pending']);
            try {
                $controller->process($wh->id);
                $retried++;
            } catch (\Throwable) {
                // left for inspection
            }
        }

        return "Retried {$failed->count()} failed webhook(s); {$retried} processed successfully.";
    }

    private static function fixRetryJobs(): string
    {
        $count = Schema::hasTable('failed_jobs') ? DB::table('failed_jobs')->count() : 0;
        if ($count > 0) {
            Artisan::call('queue:retry', ['id' => ['all']]);
        }
        Artisan::call('queue:restart');

        return "Queued {$count} failed job(s) for retry and signaled queue workers to restart.";
    }

    private static function fixRunMigrations(): string
    {
        Artisan::call('migrate', ['--force' => true]);
        return 'Executed pending database migrations.';
    }
}
