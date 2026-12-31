<?php

namespace App\Modules\Crm\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Crm\Models\Contact;
use App\Shared\PhoneNumber;
use App\Shared\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ContactController extends Controller
{
    public function index(Request $request)
    {
        $org = TenantContext::organization()
            ?? $request->user()?->currentOrganization
            ?? $request->user()?->organizations()->first();

        $defaultLabels = ['VIP', 'Wholesale', 'Retail', 'New Lead', 'Follow-up', 'Urgent', 'High Value', 'Support'];
        $savedLabels = $org?->metadata['contact_labels'] ?? $defaultLabels;

        // Label counts across all contacts in this organization
        $labelCounts = [];
        $displayLabels = [];
        $rawLabels = Contact::whereNotNull('label')->where('label', '!=', '')->pluck('label');
        foreach ($rawLabels as $raw) {
            foreach (explode(',', $raw) as $tag) {
                $tag = trim($tag);
                if ($tag !== '') {
                    $key = strtolower($tag);
                    $labelCounts[$key] = ($labelCounts[$key] ?? 0) + 1;
                    if (!isset($displayLabels[$key])) {
                        $displayLabels[$key] = $tag;
                    }
                }
            }
        }

        foreach ($savedLabels as $saved) {
            $key = strtolower($saved);
            if (!isset($displayLabels[$key])) {
                $displayLabels[$key] = $saved;
            }
        }

        $allLabels = array_values($displayLabels);
        sort($allLabels);

        $totalCount = Contact::count();

        // Build filtered query
        $query = Contact::query();

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('contact_name', 'like', "%{$search}%")
                  ->orWhere('contact_phone', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('city', 'like', "%{$search}%")
                  ->orWhere('label', 'like', "%{$search}%");
            });
        }

        $label = trim((string) $request->input('label', 'ALL'));
        if ($label !== '' && strcasecmp($label, 'ALL') !== 0) {
            $query->where('label', 'like', "%{$label}%");
        }

        $perPage = (int) $request->input('per_page', 25);
        if ($perPage < 5 || $perPage > 100) {
            $perPage = 25;
        }

        $paginated = $query->orderByDesc('last_message_at')
            ->orderByDesc('created_at')
            ->paginate($perPage)
            ->withQueryString();

        $transformedData = $paginated->through(fn ($c) => [
            'id' => $c->id,
            'name' => $c->contact_name ?: $c->contact_phone,
            'phone' => $c->contact_phone,
            'email' => $c->email ?: '—',
            'city' => $c->city ?: '—',
            'stage' => $c->pipeline_stage,
            'label' => $c->label ?: '',
            'consent' => $c->is_opted_in ? 'opted_in' : 'opted_out',
        ]);

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($transformedData);
        }

        return Inertia::render('contacts/index', [
            'paginatedContacts' => $transformedData,
            'initialContacts' => $transformedData->items(),
            'initialLabels' => $allLabels,
            'labelCounts' => $labelCounts,
            'totalCount' => $totalCount,
            'filters' => [
                'search' => $search,
                'label' => $label,
                'per_page' => $perPage,
                'page' => $paginated->currentPage(),
            ],
        ]);
    }

    public function saveLabel(Request $request)
    {
        $newLabel = trim($request->input('name') ?? '');
        if (!$newLabel) {
            return back();
        }

        $org = TenantContext::organization()
            ?? $request->user()?->currentOrganization
            ?? $request->user()?->organizations()->first();

        if ($org) {
            $meta = $org->metadata ?? [];
            $labels = $meta['contact_labels'] ?? ['VIP', 'Wholesale', 'Retail', 'New Lead', 'Follow-up', 'Urgent', 'High Value', 'Support'];
            if (!in_array($newLabel, $labels, true)) {
                $labels[] = $newLabel;
                $meta['contact_labels'] = array_values(array_unique($labels));
                $org->update(['metadata' => $meta]);
            }
        }

        return back()->with('success', "Label \"{$newLabel}\" saved.");
    }

    public function deleteLabel(Request $request)
    {
        $toDelete = trim($request->input('name') ?? '');
        if (!$toDelete) {
            return back();
        }

        $org = TenantContext::organization()
            ?? $request->user()?->currentOrganization
            ?? $request->user()?->organizations()->first();

        if ($org) {
            // 1. Remove from organization metadata saved labels
            $meta = $org->metadata ?? [];
            $labels = $meta['contact_labels'] ?? ['VIP', 'Wholesale', 'Retail', 'New Lead', 'Follow-up', 'Urgent', 'High Value', 'Support'];
            $meta['contact_labels'] = array_values(array_filter($labels, fn ($l) => strcasecmp($l, $toDelete) !== 0));
            $org->update(['metadata' => $meta]);

            // 2. Remove this label from all contacts that currently have it attached
            $contactsWithLabel = Contact::where('organization_id', $org->id)
                ->whereNotNull('label')
                ->where('label', '!=', '')
                ->get();

            foreach ($contactsWithLabel as $contact) {
                $tags = array_map('trim', explode(',', $contact->label));
                $remaining = array_values(array_filter($tags, fn ($t) => strcasecmp($t, $toDelete) !== 0));
                $newLabelValue = count($remaining) > 0 ? implode(', ', $remaining) : null;
                if ($newLabelValue !== $contact->label) {
                    $contact->update(['label' => $newLabelValue]);
                }
            }
        }

        return back()->with('success', "Label \"{$toDelete}\" deleted successfully.");
    }
    private function data(Request $request): array
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'phone' => 'required|string|max:30',
            'email' => 'nullable|email|max:255',
            'city' => 'nullable|string|max:100',
            'stage' => 'nullable|in:New,Contacted,Interested,Qualified,Proposal,Negotiation,Won,Lost',
            'label' => 'nullable|string|max:100',
            'opt_in' => 'required|boolean',
        ]);
        return [
            'contact_name' => $data['name'],
            'contact_phone' => (new PhoneNumber($data['phone']))->getE164(),
            'email' => $data['email'] ?? null,
            'city' => $data['city'] ?? null,
            'pipeline_stage' => $data['stage'] ?? 'New',
            'label' => $data['label'] ?? null,
            'is_opted_in' => $data['opt_in'],
        ];
    }
    public function store(Request $request)
    {
        $data = $this->data($request);
        Contact::updateOrCreate(['organization_id' => TenantContext::id(), 'contact_phone' => $data['contact_phone']], $data);
        return back()->with('success', 'Contact saved.');
    }
    public function update(Request $request, string $id)
    {
        $contact = Contact::findOrFail($id);
        $data = $this->data($request);

        $existsOther = Contact::where('organization_id', TenantContext::id())
            ->where('contact_phone', $data['contact_phone'])
            ->whereKeyNot($id)
            ->exists();

        if ($existsOther) {
            throw ValidationException::withMessages([
                'phone' => 'This phone number already belongs to another contact.',
            ]);
        }

        // If phone number changed, keep conversation history in sync with the new number
        if ($contact->contact_phone !== $data['contact_phone']) {
            \App\Modules\Messaging\Models\Conversation::withoutGlobalScopes()
                ->where('organization_id', TenantContext::id())
                ->where(function ($q) use ($contact) {
                    $q->where('contact_id', $contact->id)
                      ->orWhere('contact_phone', $contact->contact_phone);
                })
                ->update(['contact_phone' => $data['contact_phone']]);
        }

        $contact->update($data);
        return back()->with('success', 'Contact updated successfully.');
    }
    public function destroy(string $id)
    {
        Contact::findOrFail($id)->delete(); return back()->with('success', 'Contact archived. Message histories retained.');
    }
    public function bulk(Request $request)
    {
        $data = $request->validate([
            'contacts' => 'required|array|max:10000',
            'contacts.*.name' => 'nullable|string|max:100',
            'contacts.*.phone' => 'required|string|max:30',
            'contacts.*.label' => 'nullable|string|max:100',
            'consent_confirmed' => 'accepted'
        ]);
        DB::transaction(function () use ($data) {
            foreach ($data['contacts'] as $row) {
                $phone = (new PhoneNumber($row['phone']))->getE164();
                Contact::firstOrCreate(
                    ['organization_id' => TenantContext::id(), 'contact_phone' => $phone],
                    ['contact_name' => $row['name'] ?? $phone, 'label' => $row['label'] ?? null, 'is_opted_in' => true]
                );
            }
        });
        return back()->with('success', 'Contacts imported. Existing opt-out choices retained.');
    }
    public function duplicates()
    {
        // E.164 normalization and a database unique key prevent duplicate phone records.
        return response()->json(['duplicates' => [], 'total_duplicates' => 0]);
    }
    public function merge(Request $request)
    {
        $data = $request->validate(['primary_id' => 'required|uuid','duplicate_ids' => 'required|array|min:1', 'duplicate_ids.*' => 'required|uuid|different:primary_id']);
        DB::transaction(function () use ($data) {
            $primary = Contact::findOrFail($data['primary_id']);
            foreach (Contact::whereIn('id', $data['duplicate_ids'])->get() as $duplicate) {
                abort_unless($duplicate->contact_phone === $primary->contact_phone, 422, 'Contacts with different numbers must keep separate histories.');
                $duplicate->conversations()->update(['contact_id' => $primary->id]); $duplicate->delete();
            }
        });
        return back()->with('success', 'Contact details merged. Per-number conversations retained.');
    }
}
