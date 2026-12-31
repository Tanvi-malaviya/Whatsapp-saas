<?php

namespace Tests\Feature;

use App\Models\SystemErrorLog;
use App\Models\User;
use App\Modules\Foundation\Models\Organization;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminErrorLogsTest extends TestCase
{
    use RefreshDatabase;

    public function test_http_errors_are_captured_with_severity_and_super_admin_can_fix_them(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $regularUser = User::factory()->create(['is_super_admin' => false]);

        $org = Organization::create([
            'name' => 'Error Test Org',
            'slug' => 'error-test-org',
            'subscription_plan' => 'annual',
            'status' => 'active',
            'metadata' => [
                'ai_agent' => [
                    'enabled' => true,
                    'provider' => 'anthropic',
                    'model' => 'claude-sonnet-4-20250514',
                ],
            ],
        ]);

        // 1. Trigger a 404 -> logged as Normal
        $this->actingAs($regularUser)->get('/this-route-does-not-exist-xyz')->assertNotFound();
        $this->assertDatabaseHas('system_error_logs', [
            'status_code' => 404,
            'severity' => 'Normal',
        ]);

        // 2. Capture a High severity retired-model error
        \App\Services\ErrorLogService::capture(
            new \RuntimeException('Claude Error: model: claude-sonnet-4-20250514 was not found. It was retired.'),
            null,
            500
        );

        $highLog = SystemErrorLog::where('severity', 'High')->first();
        $this->assertNotNull($highLog);
        $this->assertEquals('upgrade_ai_models', $highLog->fix_action);

        // 3. Regular user cannot view /admin/logs
        $this->actingAs($regularUser)->get('/admin/logs')->assertRedirect();

        // 4. Super admin views /admin/logs
        $this->actingAs($admin)->get('/admin/logs')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('admin/logs')
                ->where('counts.high', 1)
                ->where('counts.normal', 1)
            );

        // 5. One-click auto-fix upgrades retired AI model and resolves the log
        $this->actingAs($admin)->postJson("/admin/logs/{$highLog->id}/fix")
            ->assertOk()
            ->assertJson(['success' => true]);

        $this->assertTrue($highLog->fresh()->is_resolved);
        $this->assertEquals('claude-sonnet-5-6', $org->fresh()->metadata['ai_agent']['model']);

        // 6. Clear resolved logs
        $this->actingAs($admin)->deleteJson('/admin/logs/clear-resolved')->assertOk();
        $this->assertDatabaseMissing('system_error_logs', ['id' => $highLog->id]);
    }
}
