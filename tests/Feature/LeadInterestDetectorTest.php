<?php

namespace Tests\Feature;

use App\Modules\Foundation\Models\Organization;
use App\Modules\Messaging\Models\Conversation;
use App\Services\LeadInterestDetector;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LeadInterestDetectorTest extends TestCase
{
    use RefreshDatabase;

    public function test_casual_greetings_do_not_move_to_interested_but_real_intent_does(): void
    {
        $org = Organization::create([
            'name' => 'Stages Org',
            'slug' => 'stages-org',
            'subscription_plan' => 'annual',
            'status' => 'active',
        ]);

        $conv = Conversation::create([
            'organization_id' => $org->id,
            'contact_phone' => '+919999900077',
            'contact_name' => 'Rahul Patel',
            'pipeline_stage' => 'New',
            'status' => 'open',
        ]);

        $detector = app(LeadInterestDetector::class);

        // 1. Casual greetings must NOT move to Interested
        $this->assertNull($detector->evaluate($conv, 'Hi'));
        $this->assertNull($detector->evaluate($conv, 'Hello good morning'));
        $this->assertNull($detector->evaluate($conv, 'Ok thanks'));
        $this->assertEquals('New', $conv->fresh()->pipeline_stage);

        // 2. Genuine pricing/service inquiry moves to Interested with topic & trigger
        $res = $detector->evaluate($conv, 'What is the pricing for your annual plan?');
        $this->assertNotNull($res);
        $this->assertEquals('Pricing & Plans', $res['topic']);
        $this->assertEquals('What is the pricing for your annual plan?', $res['trigger_text']);

        $conv->refresh();
        $this->assertEquals('Interested', $conv->pipeline_stage);
        $this->assertEquals('Pricing & Plans', $conv->bot_state['interest']['topic']);

        // 3. Lead already in Qualified should NOT be downgraded back to Interested
        $conv->update(['pipeline_stage' => 'Qualified']);
        $detector->evaluate($conv, 'Can we book a demo tomorrow?');
        $this->assertEquals('Qualified', $conv->fresh()->pipeline_stage);
        $this->assertEquals('Product Demo / Trial', $conv->fresh()->bot_state['interest']['topic']);
    }
}
