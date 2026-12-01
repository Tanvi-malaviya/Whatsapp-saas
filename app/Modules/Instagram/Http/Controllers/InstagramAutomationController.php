<?php

namespace App\Modules\Instagram\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Foundation\Models\Organization;
use App\Modules\Instagram\Models\InstagramAccount;
use App\Modules\Instagram\Models\InstagramAutomation;
use App\Shared\TenantContext;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InstagramAutomationController extends Controller
{
    private function org(): Organization
    {
        return TenantContext::get() ?? abort(403, 'Select an authorized workspace.');
    }

    /**
     * Automations list & builder page
     */
    public function index(Request $request): Response
    {
        $org = $this->org();

        $accounts = InstagramAccount::where('organization_id', $org->id)
            ->where('status', '!=', 'revoked')
            ->get(['id', 'username', 'name', 'status']);

        $automations = InstagramAutomation::where('organization_id', $org->id)
            ->with('instagramAccount:id,username,name')
            ->latest()
            ->get()
            ->map(fn ($auto) => [
                'id' => $auto->id,
                'name' => $auto->name,
                'trigger_type' => $auto->trigger_type,
                'keywords' => $auto->keywords ?? [],
                'match_type' => $auto->match_type,
                'post_id' => $auto->post_id,
                'public_reply_text' => $auto->public_reply_text,
                'private_reply_text' => $auto->private_reply_text,
                'quick_replies' => $auto->quick_replies ?? [],
                'ai_fallback_enabled' => $auto->ai_fallback_enabled,
                'human_handoff_enabled' => $auto->human_handoff_enabled,
                'is_active' => $auto->is_active,
                'account' => $auto->instagramAccount ? [
                    'id' => $auto->instagramAccount->id,
                    'username' => $auto->instagramAccount->username,
                ] : null,
                'created_at' => $auto->created_at->format('d M Y'),
            ]);

        return Inertia::render('instagram/automations', [
            'automations' => $automations,
            'accounts' => $accounts,
        ]);
    }

    /**
     * Store or update an automation rule (Comment-to-DM or DM keyword)
     */
    public function store(Request $request)
    {
        $org = $this->org();

        $validated = $request->validate([
            'id' => 'nullable|uuid',
            'ig_account_id' => 'nullable|uuid',
            'name' => 'required|string|max:100',
            'trigger_type' => 'required|in:comment_to_dm,dm_keyword,all_comments',
            'keywords' => 'nullable|array',
            'keywords.*' => 'string|max:50',
            'match_type' => 'required|in:contains,exact',
            'post_id' => 'nullable|string|max:100',
            'public_reply_text' => 'nullable|string|max:500',
            'private_reply_text' => 'required|string|max:1000',
            'quick_replies' => 'nullable|array',
            'quick_replies.*' => 'string|max:30',
            'ai_fallback_enabled' => 'nullable|boolean',
            'human_handoff_enabled' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
        ]);

        $data = [
            'organization_id' => $org->id,
            'ig_account_id' => $validated['ig_account_id'] ?? null,
            'name' => $validated['name'],
            'trigger_type' => $validated['trigger_type'],
            'keywords' => array_values(array_filter(array_map('trim', $validated['keywords'] ?? []))),
            'match_type' => $validated['match_type'],
            'post_id' => $validated['post_id'] ?? null,
            'public_reply_text' => $validated['public_reply_text'] ?? null,
            'private_reply_text' => $validated['private_reply_text'],
            'quick_replies' => array_values(array_filter(array_map('trim', $validated['quick_replies'] ?? []))),
            'ai_fallback_enabled' => (bool) ($validated['ai_fallback_enabled'] ?? false),
            'human_handoff_enabled' => (bool) ($validated['human_handoff_enabled'] ?? true),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ];

        if (! empty($validated['id'])) {
            $automation = InstagramAutomation::where('organization_id', $org->id)->findOrFail($validated['id']);
            $automation->update($data);
            $msg = 'Automation rule updated successfully!';
        } else {
            InstagramAutomation::create($data);
            $msg = 'New Instagram automation created successfully!';
        }

        return redirect()->back()->with('success', $msg);
    }

    /**
     * Toggle automation active state
     */
    public function toggle(string $id)
    {
        $org = $this->org();
        $automation = InstagramAutomation::where('organization_id', $org->id)->findOrFail($id);
        $automation->update(['is_active' => ! $automation->is_active]);

        return redirect()->back()->with('success', 'Automation status updated.');
    }

    /**
     * Delete an automation rule
     */
    public function destroy(string $id)
    {
        $org = $this->org();
        $automation = InstagramAutomation::where('organization_id', $org->id)->findOrFail($id);
        $automation->delete();

        return redirect()->back()->with('success', 'Automation deleted successfully.');
    }
}
