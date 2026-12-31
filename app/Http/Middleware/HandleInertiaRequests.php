<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
                'isSuperAdmin' => $request->user()?->isSuperAdmin() ?? false,
                'isB2BAgent' => $request->user()?->isB2BAgent() ?? false,
            ],
            'tenant' => function () use ($request) {
                $user = $request->user();
                $currentOrg = $user?->currentOrganization
                    ?? \App\Shared\TenantContext::get();
                return [
                    'current' => $currentOrg ? [
                        'id' => $currentOrg->id,
                        'name' => $currentOrg->name,
                        'slug' => $currentOrg->slug,
                        'status' => $currentOrg->status,
                        'subscription_plan' => $currentOrg->subscription_plan,
                        'subscription_expires_at' => $currentOrg->subscription_expires_at?->toIso8601String(),
                        'days_until_expiry' => $currentOrg->daysUntilExpiry(),
                        'is_active' => $currentOrg->isSubscriptionActive(),
                    ] : null,
                    'organizations' => $user?->organizations ?? ($currentOrg ? [$currentOrg] : []),
                    'role' => $user && $currentOrg ? $user->roleIn($currentOrg) : null,
                ];
            },
            'wallet' => function () use ($request) {
                $org = $request->user()?->currentOrganization ?? \App\Shared\TenantContext::get();
                if (! $org) {
                    return null;
                }
                return app(\App\Services\WalletService::class)->getBalances($org);
            },
            'whatsapp' => function () use ($request) {
                $orgId = $request->user()?->current_organization_id
                    ?? \App\Shared\TenantContext::id();

                $channels = \App\Modules\MetaConnection\Models\WhatsAppChannel::where('organization_id', $orgId)
                    ->where('status', 'connected')
                    ->orderBy('is_default', 'desc')
                    ->orderBy('created_at', 'desc')
                    ->get();

                $defaultChannel = $channels->firstWhere('is_default', true) ?? $channels->first();
                $sessionChannelId = session('active_channel_id');
                $activeChannel = ($sessionChannelId && $sessionChannelId !== 'all')
                    ? ($channels->firstWhere('id', $sessionChannelId) ?? $defaultChannel)
                    : ($sessionChannelId === 'all' ? null : $defaultChannel);

                return [
                    'isConnected' => $channels->isNotEmpty(),
                    'count' => $channels->count(),
                    'activeChannelId' => $sessionChannelId === 'all' ? 'all' : ($activeChannel?->id ?? 'all'),
                    'activeChannelName' => $sessionChannelId === 'all' ? 'All Numbers' : ($activeChannel?->name ?? 'WhatsApp'),
                    'phoneNumber' => $sessionChannelId === 'all' ? 'All Numbers' : $activeChannel?->phone_number,
                    'name' => $activeChannel?->name,
                    'channels' => $channels->map(fn($c) => [
                        'id' => $c->id,
                        'name' => $c->name,
                        'phoneNumber' => $c->phone_number,
                        'isDefault' => (bool) $c->is_default,
                        'quality' => $c->quality_rating ?? 'GREEN',
                    ])->values()->all(),
                ];
            },
            'inboxUnreadCount' => function () use ($request) {
                if (! $request->user()) {
                    return 0;
                }
                $orgId = $request->user()?->current_organization_id ?? \App\Shared\TenantContext::id();
                if (! $orgId) {
                    return 0;
                }

                return \App\Modules\Messaging\Models\Conversation::where('organization_id', $orgId)
                    ->where('unread_count', '>', 0)
                    ->count();
            },
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
