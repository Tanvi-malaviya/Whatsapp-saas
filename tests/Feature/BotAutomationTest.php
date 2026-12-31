<?php

namespace Tests\Feature;

use App\Models\KnowledgeDocument;
use App\Models\User;
use App\Modules\Bot\Models\BotFlow;
use App\Modules\Bot\Models\BotRule;
use App\Modules\Foundation\Models\Organization;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BotAutomationTest extends TestCase
{
    use RefreshDatabase;

    private function createOrgUser(): array
    {
        $user = User::factory()->create();
        $org = Organization::create([
            'name' => 'Bot Test Org',
            'slug' => 'bot-test-org',
            'subscription_plan' => 'annual',
            'status' => 'active',
        ]);
        $user->organizations()->attach($org->id, ['role' => 'Owner']);
        $user->update(['current_organization_id' => $org->id]);

        return [$user, $org];
    }

    public function test_bot_flow_toggle_update_delete_and_clear_all(): void
    {
        [$user, $org] = $this->createOrgUser();

        $flow = BotFlow::create([
            'organization_id' => $org->id,
            'name' => 'Welcome Menu',
            'trigger_keywords' => 'hi, menu',
            'status' => 'active',
            'greeting_message' => 'Hello! Pick an option:',
            'options' => [
                ['id' => '1', 'label' => 'Pricing', 'reply_text' => 'Starts at Rs 499', 'action_type' => 'reply'],
            ],
        ]);

        // Toggle (pause) should succeed, not 404
        $toggleResp = $this->actingAs($user)->patch("/flows/{$flow->id}/toggle");
        $toggleResp->assertRedirect();
        $this->assertEquals('draft', $flow->fresh()->status);

        // Update should succeed, not 404
        $updateResp = $this->actingAs($user)->put("/flows/{$flow->id}", [
            'name' => 'Updated Menu',
            'trigger_keywords' => 'hi, help',
            'status' => 'active',
            'greeting_message' => 'Updated greeting',
            'options' => [
                ['id' => '1', 'label' => 'Support', 'reply_text' => 'We are here', 'action_type' => 'reply'],
            ],
        ]);
        $updateResp->assertRedirect();
        $this->assertEquals('Updated Menu', $flow->fresh()->name);

        // Delete should succeed, not 404
        $deleteResp = $this->actingAs($user)->delete("/flows/{$flow->id}");
        $deleteResp->assertRedirect();
        $this->assertDatabaseMissing('bot_flows', ['id' => $flow->id]);

        // Create two flows and clear all
        BotFlow::create([
            'organization_id' => $org->id,
            'name' => 'Flow A',
            'trigger_keywords' => 'a',
            'status' => 'active',
            'greeting_message' => 'Hi A',
            'options' => [['id' => '1', 'label' => 'One', 'reply_text' => '1']],
        ]);
        BotFlow::create([
            'organization_id' => $org->id,
            'name' => 'Flow B',
            'trigger_keywords' => 'b',
            'status' => 'draft',
            'greeting_message' => 'Hi B',
            'options' => [['id' => '1', 'label' => 'Two', 'reply_text' => '2']],
        ]);

        $clearResp = $this->actingAs($user)->delete('/flows/clear-all');
        $clearResp->assertRedirect();
        $this->assertEquals(0, BotFlow::withoutGlobalScopes()->where('organization_id', $org->id)->count());
    }

    public function test_auto_responder_and_ai_agent_clear_endpoints(): void
    {
        [$user, $org] = $this->createOrgUser();

        $org->update([
            'metadata' => [
                'auto_responder' => ['welcome_enabled' => true],
                'ai_agent' => ['enabled' => true, 'model' => 'gpt-4o-mini'],
            ],
        ]);

        BotRule::create([
            'organization_id' => $org->id,
            'keywords' => 'price',
            'match_type' => 'contains',
            'reply_text' => 'Rs 999',
            'is_enabled' => true,
            'priority' => 0,
        ]);

        KnowledgeDocument::create([
            'organization_id' => $org->id,
            'name' => 'brochure.pdf',
            'size' => 1024,
            'content' => 'Sample content',
        ]);

        $this->actingAs($user)->postJson('/auto-responder/clear')->assertOk();
        $this->actingAs($user)->postJson('/ai-agent/clear')->assertOk();

        $org->refresh();
        $user->refresh();
        $this->assertArrayNotHasKey('auto_responder', $org->metadata ?? []);
        $this->assertArrayNotHasKey('ai_agent', $org->metadata ?? []);
        $this->assertEquals(0, BotRule::withoutGlobalScopes()->where('organization_id', $org->id)->count());
        $this->assertEquals(0, KnowledgeDocument::withoutGlobalScopes()->where('organization_id', $org->id)->count());

        $this->actingAs($user)->get('/auto-responder')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('hasSavedData', false));

        $this->actingAs($user)->get('/ai-agent')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('hasSavedData', false));
    }

    public function test_ai_agent_replies_on_non_default_whatsapp_numbers(): void
    {
        [$user, $org] = $this->createOrgUser();

        $secondaryChannel = \App\Modules\MetaConnection\Models\WhatsAppChannel::create([
            'organization_id' => $org->id,
            'name' => 'Support Line 2',
            'phone_number' => '+919898000002',
            'phone_number_id' => 'pn_202',
            'waba_id' => 'waba_202',
            'access_token' => 'test_token',
            'status' => 'connected',
            'is_default' => false,
        ]);

        $org->update([
            'metadata' => [
                'ai_agent_channels' => [
                    $secondaryChannel->id => [
                        'enabled' => true,
                        'provider' => 'anthropic',
                        'api_key' => 'test-claude-key',
                        'model' => 'claude-sonnet-5-6',
                        'language' => 'en',
                        'system_prompt' => 'Answer concisely.',
                        'temperature' => 0.4,
                    ],
                ],
            ],
        ]);

        $conversation = \App\Modules\Messaging\Models\Conversation::create([
            'organization_id' => $org->id,
            'channel_id' => $secondaryChannel->id,
            'channel_phone_number_id' => 'pn_202',
            'contact_phone' => '+919999900099',
            'contact_name' => 'Test Customer',
            'status' => 'open',
        ]);

        \Illuminate\Support\Facades\Http::fake([
            'https://api.anthropic.com/v1/messages' => \Illuminate\Support\Facades\Http::response([
                'content' => [
                    ['type' => 'thinking', 'thinking' => 'Internal reasoning...'],
                    ['type' => 'text', 'text' => 'Hello from secondary channel AI!'],
                ],
            ], 200),
        ]);

        $reply = app(\App\Services\AutomationService::class)->reply($org, $conversation, 'Hi there', true);
        $this->assertEquals('Hello from secondary channel AI!', $reply);
    }

    public function test_bot_flow_sends_interactive_tap_buttons_and_list_and_matches_tap(): void
    {
        [$user, $org] = $this->createOrgUser();

        // 1. Flow with <= 3 options -> Interactive Reply Buttons
        BotFlow::create([
            'organization_id' => $org->id,
            'name' => 'Quick Menu',
            'trigger_keywords' => 'menu',
            'status' => 'active',
            'greeting_message' => 'Tap an option below:',
            'options' => [
                ['id' => 'opt_price', 'label' => 'Pricing', 'reply_text' => 'Starts at Rs 499', 'action_type' => 'reply'],
                ['id' => 'opt_demo', 'label' => 'Book Demo', 'reply_text' => 'Demo booked!', 'action_type' => 'reply'],
            ],
        ]);

        $conv = \App\Modules\Messaging\Models\Conversation::create([
            'organization_id' => $org->id,
            'contact_phone' => '+919999900088',
            'contact_name' => 'Tap User',
            'status' => 'open',
        ]);

        $res = app(\App\Services\AutomationService::class)->replyWithMeta($org, $conv, 'menu', true);
        $this->assertEquals('bot_flow', $res['source']);
        $this->assertEquals('interactive', $res['payload']['type']);
        $this->assertEquals('button', $res['payload']['interactive']['type']);
        $this->assertCount(2, $res['payload']['interactive']['action']['buttons']);
        $this->assertEquals('opt_price', $res['payload']['interactive']['action']['buttons'][0]['reply']['id']);
        $this->assertEquals('Pricing', $res['payload']['interactive']['action']['buttons'][0]['reply']['title']);

        // Simulate user tapping the button (returns button id 'opt_price')
        $tapRes = app(\App\Services\AutomationService::class)->replyWithMeta($org, $conv->fresh(), 'opt_price', false);
        $this->assertEquals('Starts at Rs 499', $tapRes['text']);

        // 2. Flow with 4+ options -> Interactive List
        BotFlow::create([
            'organization_id' => $org->id,
            'name' => 'Full Catalog',
            'trigger_keywords' => 'services',
            'status' => 'active',
            'greeting_message' => 'Choose a service:',
            'options' => [
                ['id' => 's1', 'label' => 'Service 1', 'reply_text' => 'S1', 'action_type' => 'reply'],
                ['id' => 's2', 'label' => 'Service 2', 'reply_text' => 'S2', 'action_type' => 'reply'],
                ['id' => 's3', 'label' => 'Service 3', 'reply_text' => 'S3', 'action_type' => 'reply'],
                ['id' => 's4', 'label' => 'Service 4', 'reply_text' => 'S4', 'action_type' => 'reply'],
            ],
        ]);

        $conv2 = \App\Modules\Messaging\Models\Conversation::create([
            'organization_id' => $org->id,
            'contact_phone' => '+919999900089',
            'contact_name' => 'List User',
            'status' => 'open',
        ]);

        $listRes = app(\App\Services\AutomationService::class)->replyWithMeta($org, $conv2, 'services', true);
        $this->assertEquals('interactive', $listRes['payload']['type']);
        $this->assertEquals('list', $listRes['payload']['interactive']['type']);
        $this->assertCount(4, $listRes['payload']['interactive']['action']['sections'][0]['rows']);
    }

    public function test_saving_ai_agent_verifies_api_key_and_reports_status(): void
    {
        [$user, $org] = $this->createOrgUser();

        \Illuminate\Support\Facades\Http::fake([
            'https://api.openai.com/v1/models' => \Illuminate\Support\Facades\Http::response(['data' => []], 200),
        ]);

        $okResp = $this->actingAs($user)->postJson('/ai-agent', [
            'enabled' => true,
            'provider' => 'openai',
            'api_key' => 'sk-valid-test-key',
            'model' => 'gpt-6.2-sol',
            'language' => 'multilingual',
            'system_prompt' => 'Help customers.',
            'temperature' => 0.4,
        ]);

        $okResp->assertOk()->assertJson([
            'success' => true,
            'verified' => true,
        ]);
    }

    public function test_ai_agent_only_replies_on_configured_number(): void
    {
        [$user, $org] = $this->createOrgUser();

        $ch1 = \App\Modules\MetaConnection\Models\WhatsAppChannel::create([
            'organization_id' => $org->id,
            'name' => 'Line 1',
            'phone_number' => '+919898000011',
            'phone_number_id' => 'pn_11',
            'waba_id' => 'waba_11',
            'access_token' => 'test_token',
            'status' => 'connected',
            'is_default' => true,
        ]);

        $ch2 = \App\Modules\MetaConnection\Models\WhatsAppChannel::create([
            'organization_id' => $org->id,
            'name' => 'Line 2',
            'phone_number' => '+919898000022',
            'phone_number_id' => 'pn_22',
            'waba_id' => 'waba_22',
            'access_token' => 'test_token',
            'status' => 'connected',
            'is_default' => false,
        ]);

        // Enable AI Agent ONLY on ch1
        $org->update([
            'metadata' => [
                'ai_agent_channels' => [
                    $ch1->id => [
                        'enabled' => true,
                        'provider' => 'openai',
                        'api_key' => 'sk-test',
                        'model' => 'gpt-6.2-sol',
                    ],
                ],
            ],
        ]);

        $convOnCh2 = \App\Modules\Messaging\Models\Conversation::create([
            'organization_id' => $org->id,
            'channel_id' => $ch2->id,
            'channel_phone_number_id' => 'pn_22',
            'contact_phone' => '+919999900055',
            'contact_name' => 'Ch2 User',
            'status' => 'open',
        ]);

        $reply = app(\App\Services\AutomationService::class)->reply($org, $convOnCh2, 'Hello', true);
        $this->assertNull($reply);
    }
}
