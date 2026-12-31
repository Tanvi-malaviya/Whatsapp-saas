<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Foundation\Models\Organization;
use App\Modules\Messaging\Models\Conversation;
use App\Modules\Messaging\Models\Message;
use App\Modules\MetaConnection\Models\WhatsAppChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InboxPrioritySortTest extends TestCase
{
    use RefreshDatabase;

    public function test_inbox_puts_unread_and_inbound_replies_at_top(): void
    {
        $user = User::factory()->create();
        $org = Organization::create([
            'name' => 'Inbox Org',
            'slug' => 'inbox-org',
            'subscription_plan' => 'annual',
            'status' => 'active',
        ]);
        $user->organizations()->attach($org->id, ['role' => 'Owner']);
        $user->update(['current_organization_id' => $org->id]);

        WhatsAppChannel::create([
            'organization_id' => $org->id,
            'name' => 'Main Line',
            'phone_number' => '+919898000001',
            'phone_number_id' => 'pn_101',
            'waba_id' => 'waba_101',
            'access_token' => 'test_token',
            'status' => 'connected',
            'is_default' => true,
        ]);

        // 1. Newest outbound-only conversation (read)
        $outboundConv = Conversation::create([
            'organization_id' => $org->id,
            'channel_phone_number_id' => 'pn_101',
            'contact_phone' => '+919999900001',
            'contact_name' => 'Outbound Only',
            'status' => 'open',
            'unread_count' => 0,
            'last_message_at' => now(),
        ]);
        Message::create([
            'organization_id' => $org->id,
            'conversation_id' => $outboundConv->id,
            'direction' => 'outbound',
            'sender_type' => 'agent',
            'type' => 'text',
            'content' => 'Broadcast sent',
            'status' => 'delivered',
        ]);

        // 2. Older conversation where customer replied (read, awaiting agent reply)
        $repliedReadConv = Conversation::create([
            'organization_id' => $org->id,
            'channel_phone_number_id' => 'pn_101',
            'contact_phone' => '+919999900002',
            'contact_name' => 'Replied Read',
            'status' => 'open',
            'unread_count' => 0,
            'last_message_at' => now()->subMinutes(10),
        ]);
        Message::create([
            'organization_id' => $org->id,
            'conversation_id' => $repliedReadConv->id,
            'direction' => 'inbound',
            'sender_type' => 'contact',
            'type' => 'text',
            'content' => 'I have a question',
            'status' => 'received',
        ]);

        // 3. Oldest conversation with unread inbound reply
        $unreadConv = Conversation::create([
            'organization_id' => $org->id,
            'channel_phone_number_id' => 'pn_101',
            'contact_phone' => '+919999900003',
            'contact_name' => 'Unread Reply',
            'status' => 'open',
            'unread_count' => 2,
            'last_message_at' => now()->subMinutes(20),
        ]);
        Message::create([
            'organization_id' => $org->id,
            'conversation_id' => $unreadConv->id,
            'direction' => 'inbound',
            'sender_type' => 'contact',
            'type' => 'text',
            'content' => 'Hello please help',
            'status' => 'received',
        ]);

        $resp = $this->actingAs($user)->getJson('/inbox/sync');
        $resp->assertOk();

        $threads = $resp->json('threads');
        $this->assertCount(3, $threads);
        $this->assertEquals('Outbound Only', $threads[0]['contactName']);
        $this->assertEquals('Replied Read', $threads[1]['contactName']);
        $this->assertEquals('Unread Reply', $threads[2]['contactName']);
        $this->assertEquals(3, $resp->json('pagination.total'));
        $this->assertFalse($resp->json('pagination.hasMore'));

        // Server-side tab filtering: status=unread returns only unread chats
        $unreadResp = $this->actingAs($user)->getJson('/inbox/sync?status=unread');
        $unreadResp->assertOk();
        $this->assertCount(1, $unreadResp->json('threads'));
        $this->assertEquals('Unread Reply', $unreadResp->json('threads.0.contactName'));
        $this->assertEquals(1, $unreadResp->json('pagination.total'));
        $this->assertEquals(3, $unreadResp->json('pagination.counts.all'));
        $this->assertEquals(1, $unreadResp->json('pagination.counts.unread'));
    }

    public function test_global_channel_switch_filters_inbox_threads(): void
    {
        $user = User::factory()->create();
        $org = Organization::create([
            'name' => 'Multi Channel Org',
            'slug' => 'multi-channel-org',
            'subscription_plan' => 'annual',
            'status' => 'active',
        ]);
        $user->organizations()->attach($org->id, ['role' => 'Owner']);
        $user->update(['current_organization_id' => $org->id]);

        $ch1 = WhatsAppChannel::create([
            'organization_id' => $org->id,
            'name' => 'Line One',
            'phone_number' => '+919898000001',
            'phone_number_id' => 'pn_line_1',
            'waba_id' => 'waba_1',
            'access_token' => 'token_1',
            'status' => 'connected',
            'is_default' => true,
        ]);

        $ch2 = WhatsAppChannel::create([
            'organization_id' => $org->id,
            'name' => 'Line Two',
            'phone_number' => '+919898000002',
            'phone_number_id' => 'pn_line_2',
            'waba_id' => 'waba_2',
            'access_token' => 'token_2',
            'status' => 'connected',
            'is_default' => false,
        ]);

        Conversation::create([
            'organization_id' => $org->id,
            'channel_phone_number_id' => 'pn_line_1',
            'contact_phone' => '+919999900011',
            'contact_name' => 'Contact Line 1',
            'status' => 'open',
            'unread_count' => 1,
            'last_message_at' => now(),
        ]);

        Conversation::create([
            'organization_id' => $org->id,
            'channel_phone_number_id' => 'pn_line_2',
            'contact_phone' => '+919999900022',
            'contact_name' => 'Contact Line 2',
            'status' => 'open',
            'unread_count' => 0,
            'last_message_at' => now()->subMinute(),
        ]);

        // Default (unset / all): sees both
        $allResp = $this->actingAs($user)->getJson('/inbox/sync');
        $allResp->assertOk();
        $this->assertCount(2, $allResp->json('threads'));

        // Switch to Line 2
        $switchResp = $this->actingAs($user)->post('/channels/switch', [
            'channel_id' => $ch2->id,
        ]);
        $switchResp->assertRedirect();

        $ch2Resp = $this->actingAs($user)->getJson('/inbox/sync');
        $ch2Resp->assertOk();
        $this->assertCount(1, $ch2Resp->json('threads'));
        $this->assertEquals('Contact Line 2', $ch2Resp->json('threads.0.contactName'));
        $this->assertEquals(0, $ch2Resp->json('pagination.counts.unread'));

        // Switch back to all
        $this->actingAs($user)->post('/channels/switch', [
            'channel_id' => 'all',
        ])->assertRedirect();

        $backAllResp = $this->actingAs($user)->getJson('/inbox/sync');
        $backAllResp->assertOk();
        $this->assertCount(2, $backAllResp->json('threads'));
    }
}
