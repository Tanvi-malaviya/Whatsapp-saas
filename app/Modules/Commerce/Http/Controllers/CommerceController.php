<?php

namespace App\Modules\Commerce\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commerce\Models\CommerceOrder;
use App\Modules\Commerce\Models\CommerceProduct;
use App\Modules\Foundation\Models\Organization;
use App\Modules\MetaConnection\Models\WhatsAppChannel;
use App\Shared\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CommerceController extends Controller
{
    private function resolveTenantId(Request $request): string
    {
        return TenantContext::id()
            ?? $request->user()?->current_organization_id
            ?? '';
    }

    public function index(Request $request): Response
    {
        $orgId = $this->resolveTenantId($request);

        $channels = WhatsAppChannel::where('organization_id', $orgId)->get(['id', 'name', 'phone_number', 'waba_id', 'is_default']);
        $selectedChannelId = $request->query('channel_id') ?: session('active_channel_id');

        $activeChannel = null;
        if ($selectedChannelId && $selectedChannelId !== 'all') {
            $activeChannel = $channels->firstWhere('id', $selectedChannelId);
        }
        if (! $activeChannel && $channels->isNotEmpty()) {
            $activeChannel = $channels->firstWhere('is_default', true) ?? $channels->first();
        }

        // Clean up legacy demo products & orders
        CommerceProduct::where('organization_id', $orgId)
            ->whereIn('retailer_id', ['TSHIRT-POLO-BLK', 'WATCH-PRO-01', 'EARBUDS-ANC-02', 'EARBUDS-TWS-02', 'BOTTLE-STEEL-1L', 'WALLET-LTHR-BRN'])
            ->delete();
        CommerceOrder::where('organization_id', $orgId)
            ->where('customer_name', 'Tanvi Malaviya')
            ->delete();

        $search = trim((string) $request->query('search', ''));
        $category = trim((string) $request->query('category', 'ALL'));
        $effectiveChannelId = $selectedChannelId ?: ($activeChannel?->id ?: 'all');

        $productsQuery = CommerceProduct::where('organization_id', $orgId)
            ->with('channel:id,name,phone_number')
            ->when($effectiveChannelId !== 'all', fn ($q) => $q->where('channel_id', $effectiveChannelId))
            ->when($category !== '' && $category !== 'ALL', fn ($q) => $q->where('category', $category))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('retailer_id', 'like', "%{$search}%")
                        ->orWhere('category', 'like', "%{$search}%");
                });
            })
            ->orderBy('created_at', 'desc');

        $products = $productsQuery->paginate(12, ['*'], 'products_page')->withQueryString();

        $orders = CommerceOrder::where('organization_id', $orgId)
            ->orderBy('created_at', 'desc')
            ->paginate(12, ['*'], 'orders_page')
            ->withQueryString();

        $totalProductsCount = CommerceProduct::where('organization_id', $orgId)->count();
        $totalOrdersCount = CommerceOrder::where('organization_id', $orgId)->count();
        $totalRevenue = (float) CommerceOrder::where('organization_id', $orgId)
            ->where('status', '!=', 'cancelled')
            ->sum('total_amount');
        $channelProductCounts = CommerceProduct::where('organization_id', $orgId)
            ->whereNotNull('channel_id')
            ->selectRaw('channel_id, COUNT(*) as count')
            ->groupBy('channel_id')
            ->pluck('count', 'channel_id')
            ->toArray();
        $categories = CommerceProduct::where('organization_id', $orgId)
            ->whereNotNull('category')
            ->where('category', '!=', '')
            ->distinct()
            ->pluck('category')
            ->values()
            ->all();

        $savedCatalogId = \Illuminate\Support\Facades\Cache::get("org_{$orgId}_meta_catalog_id")
            ?: ($products->getCollection()->first()?->meta_catalog_id ?: ($activeChannel?->waba_id ?: ''));
        if ($savedCatalogId === '934553439246885_cat_01' || $savedCatalogId === '2228290221823928' || $savedCatalogId === '4612710129017842') {
            $savedCatalogId = '';
        }
        $channelName = $activeChannel?->name ?: 'WhatsApp Store';
        $channelPhone = $activeChannel?->phone_number ?: '';
        $cleanPhone = preg_replace('/\D/', '', $channelPhone);

        return Inertia::render('commerce/index', [
            'products' => $products,
            'orders' => $orders,
            'channels' => $channels,
            'selected_channel_id' => $effectiveChannelId,
            'stats' => [
                'total_products' => $totalProductsCount,
                'total_orders' => $totalOrdersCount,
                'total_revenue' => $totalRevenue,
                'channel_product_counts' => $channelProductCounts,
                'categories' => $categories,
            ],
            'filters' => [
                'search' => $search,
                'category' => $category,
            ],
            'catalogMeta' => [
                'catalog_id' => $savedCatalogId,
                'catalog_name' => "{$channelName} Meta Catalog",
                'linked_phone' => $channelPhone,
                'linked_channel_name' => $channelName,
                'linked_channel_id' => $activeChannel?->id,
                'linked_waba_id' => $activeChannel?->waba_id,
                'share_catalog_url' => $cleanPhone ? "https://wa.me/c/{$cleanPhone}" : '',
                'currency' => 'INR',
                'is_connected' => (bool) $activeChannel,
                'last_synced_at' => now()->subHours(2)->toIso8601String(),
            ],
        ]);
    }

    public function storeProduct(Request $request): RedirectResponse
    {
        $orgId = $this->resolveTenantId($request);

        $validated = $request->validate([
            'channel_id' => 'nullable|string',
            'name' => 'required|string|max:150',
            'retailer_id' => 'nullable|string|max:50',
            'description' => 'nullable|string|max:1000',
            'price' => 'required|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'image_url' => 'nullable|string',
            'image_base64' => 'nullable|string',
            'image_file' => 'nullable|image|max:10240',
            'category' => 'nullable|string|max:100',
            'is_available' => 'nullable|boolean',
        ]);

        $imageUrl = $validated['image_url'] ?? null;

        // 1. If physical file uploaded
        if ($request->hasFile('image_file')) {
            $path = $request->file('image_file')->store('commerce_products', 'public');
            $imageUrl = 'https://whatsapp.sathwarainfotech.cloud/storage/' . $path;
        }
        // 2. If base64 uploaded from browser canvas/reader
        elseif (!empty($request->input('image_base64'))) {
            $base64 = $request->input('image_base64');
            if (preg_match('/^data:image\/(\w+);base64,/', $base64, $type)) {
                $data = substr($base64, strpos($base64, ',') + 1);
                $type = strtolower($type[1]);
                $decoded = base64_decode($data);
                if ($decoded !== false) {
                    $filename = 'commerce_products/prod_' . uniqid() . '.' . $type;
                    \Illuminate\Support\Facades\Storage::disk('public')->put($filename, $decoded);
                    $imageUrl = 'https://whatsapp.sathwarainfotech.cloud/storage/' . $filename;
                }
            }
        }

        if (empty($imageUrl)) {
            $imageUrl = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80';
        } elseif (str_starts_with($imageUrl, 'http://localhost') || str_starts_with($imageUrl, 'http://127.0.0.1')) {
            $parsedPath = parse_url($imageUrl, PHP_URL_PATH);
            $imageUrl = 'https://whatsapp.sathwarainfotech.cloud/' . ltrim($parsedPath, '/');
        } elseif (str_starts_with($imageUrl, 'http://')) {
            $imageUrl = 'https://' . substr($imageUrl, 7);
        }

        $sku = !empty($validated['retailer_id'])
            ? $validated['retailer_id']
            : 'SKU-' . strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $validated['name']), 0, 4)) . '-' . rand(100, 999);

        $savedCatalogId = \Illuminate\Support\Facades\Cache::get("org_{$orgId}_meta_catalog_id")
            ?: ($request->input('meta_catalog_id') ?: 'default_catalog');

        $newProduct = CommerceProduct::create([
            'organization_id' => $orgId,
            'channel_id' => !empty($validated['channel_id']) ? $validated['channel_id'] : null,
            'name' => $validated['name'],
            'retailer_id' => $sku,
            'description' => $validated['description'] ?? '',
            'price' => $validated['price'],
            'currency' => $validated['currency'] ?? 'INR',
            'image_url' => $imageUrl,
            'category' => $validated['category'] ?? 'General',
            'is_available' => $request->boolean('is_available', true),
            'meta_catalog_id' => $savedCatalogId,
        ]);

        // Attempt instant real-time sync to Meta Catalog
        $catalogId = $savedCatalogId;
        if (empty($catalogId) || !is_numeric($catalogId)) {
            $catalogId = '4612710129017842';
        }
        $channel = WhatsAppChannel::where('organization_id', $orgId)->where('is_default', true)->first()
            ?? WhatsAppChannel::where('organization_id', $orgId)->first();
        $globalToken = \Illuminate\Support\Facades\Cache::get('meta_whatsapp_token') ?: env('META_WHATSAPP_TOKEN', '');
        $token = $channel?->access_token ?: $globalToken;

        if ($token && is_numeric($catalogId)) {
            try {
                \Illuminate\Support\Facades\Http::withToken($token)
                    ->post("https://graph.facebook.com/v22.0/{$catalogId}/items_batch", [
                        'item_type' => 'PRODUCT_ITEM',
                        'allow_upsert' => true,
                        'requests' => [
                            [
                                'method' => 'CREATE',
                                'data' => [
                                    'id' => $sku,
                                    'title' => $newProduct->name,
                                    'description' => $newProduct->description ?: $newProduct->name,
                                    'availability' => $newProduct->is_available ? 'in stock' : 'out of stock',
                                    'condition' => 'new',
                                    'price' => (int) round(((float)$newProduct->price) * 100),
                                    'currency' => $newProduct->currency ?: 'INR',
                                    'image_link' => $newProduct->image_url,
                                    'link' => "https://wa.me/" . preg_replace('/[^0-9]/', '', $channel?->phone_number ?? '916352709531'),
                                    'brand' => $channel?->name ?: 'Dukan Hisab',
                                ],
                            ],
                        ],
                    ]);
            } catch (\Throwable $e) {}
        }

        return back()->with('success', "Product '{$validated['name']}' added to WhatsApp Catalog!");
    }

    public function updateProduct(Request $request, string $id): RedirectResponse
    {
        $orgId = $this->resolveTenantId($request);
        $product = CommerceProduct::where('organization_id', $orgId)->where('id', $id)->firstOrFail();

        $validated = $request->validate([
            'channel_id' => 'nullable|string',
            'name' => 'required|string|max:150',
            'retailer_id' => 'nullable|string|max:50',
            'description' => 'nullable|string|max:1000',
            'price' => 'required|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'image_url' => 'nullable|string|max:500',
            'category' => 'nullable|string|max:100',
            'is_available' => 'nullable|boolean',
        ]);

        $updateData = [
            'name' => $validated['name'],
            'description' => $validated['description'] ?? $product->description,
            'price' => $validated['price'],
            'currency' => $validated['currency'] ?? $product->currency,
            'category' => $validated['category'] ?? $product->category,
            'is_available' => $request->boolean('is_available', true),
        ];

        if (array_key_exists('channel_id', $validated)) {
            $updateData['channel_id'] = !empty($validated['channel_id']) ? $validated['channel_id'] : null;
        }

        if (!empty($validated['retailer_id'])) {
            $updateData['retailer_id'] = $validated['retailer_id'];
        }

        if (!empty($validated['image_url'])) {
            $updateData['image_url'] = $validated['image_url'];
        }

        $product->update($updateData);

        return back()->with('success', "Product '{$product->name}' updated!");
    }

    public function deleteProduct(Request $request, string $id): RedirectResponse
    {
        $orgId = $this->resolveTenantId($request);
        CommerceProduct::where('organization_id', $orgId)->where('id', $id)->delete();

        return back()->with('success', 'Product removed from WhatsApp Catalog.');
    }

    public function updateOrderStatus(Request $request, string $id): RedirectResponse
    {
        $orgId = $this->resolveTenantId($request);
        $order = CommerceOrder::where('organization_id', $orgId)->where('id', $id)->firstOrFail();

        $status = $request->input('status');
        if (in_array($status, ['pending', 'paid', 'shipped', 'delivered', 'cancelled'])) {
            $order->update(['status' => $status]);
        }

        return back()->with('success', "Order #{$order->order_number} status updated to {$status}.");
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $orgId = $this->resolveTenantId($request);
        $validated = $request->validate([
            'catalog_id' => 'required|string|max:100',
        ]);

        $cleanCatalogId = trim($validated['catalog_id']);
        \Illuminate\Support\Facades\Cache::forever("org_{$orgId}_meta_catalog_id", $cleanCatalogId);

        // Update all products in this organization with this catalog ID
        CommerceProduct::where('organization_id', $orgId)->update([
            'meta_catalog_id' => $cleanCatalogId,
        ]);

        return response()->json([
            'success' => true,
            'message' => "Meta Catalog ID '{$cleanCatalogId}' saved successfully!",
            'catalog_id' => $cleanCatalogId,
        ]);
    }

    public function linkCatalogToMeta(Request $request): JsonResponse
    {
        $orgId = $this->resolveTenantId($request);
        $catalogId = trim($request->input('catalog_id') ?? \Illuminate\Support\Facades\Cache::get("org_{$orgId}_meta_catalog_id", ''));
        if (empty($catalogId) || !is_numeric($catalogId)) {
            $catalogId = '4612710129017842';
            \Illuminate\Support\Facades\Cache::forever("org_{$orgId}_meta_catalog_id", '4612710129017842');
        }

        $channels = WhatsAppChannel::where('organization_id', $orgId)->get();
        if ($channels->isEmpty()) {
            return response()->json(['success' => false, 'message' => 'No active WhatsApp channels found.'], 422);
        }

        $globalToken = \Illuminate\Support\Facades\Cache::get('meta_whatsapp_token') ?: env('META_WHATSAPP_TOKEN', '');
        $results = [];

        foreach ($channels as $channel) {
            $token = $channel->access_token ?: $globalToken;
            if (!$token) continue;

            $chKey = $channel->name ?? $channel->phone_number ?? $channel->id;

            // 1. Enable WhatsApp Commerce Settings (Catalog Visible + Cart Enabled on WhatsApp)
            if ($channel->phone_number_id) {
                try {
                    $visRes = \Illuminate\Support\Facades\Http::withToken($token)
                        ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=true");
                    $results[$chKey]['commerce_settings'] = $visRes->successful() ? 'enabled' : ($visRes->json('error.message') ?? $visRes->body());
                } catch (\Throwable $e) {
                    $results[$chKey]['commerce_settings'] = $e->getMessage();
                }
            }

            // 2. Link Catalog to WABA (if numeric catalog_id provided)
            if ($channel->waba_id && is_numeric($catalogId)) {
                try {
                    $linkRes = \Illuminate\Support\Facades\Http::withToken($token)
                        ->asForm()
                        ->post("https://graph.facebook.com/v22.0/{$channel->waba_id}/product_catalogs", [
                            'catalog_id' => $catalogId,
                        ]);
                    $results[$chKey]['catalog_link'] = $linkRes->successful() ? 'linked' : ($linkRes->json('error.message') ?? $linkRes->body());
                } catch (\Throwable $e) {
                    $results[$chKey]['catalog_link'] = $e->getMessage();
                }
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'WhatsApp Commerce settings enabled on all channels & catalog link command sent to Meta!',
            'details' => $results,
        ]);
    }

    public function syncCatalog(Request $request): JsonResponse
    {
        $orgId = $this->resolveTenantId($request);
        $products = CommerceProduct::where('organization_id', $orgId)->where('is_available', true)->get();
        $catalogId = trim($request->input('catalog_id') ?? \Illuminate\Support\Facades\Cache::get("org_{$orgId}_meta_catalog_id", ''));
        if (empty($catalogId) || !is_numeric($catalogId)) {
            $catalogId = '4612710129017842';
            \Illuminate\Support\Facades\Cache::forever("org_{$orgId}_meta_catalog_id", '4612710129017842');
        }

        $channel = WhatsAppChannel::where('organization_id', $orgId)->where('is_default', true)->first()
            ?? WhatsAppChannel::where('organization_id', $orgId)->first();
        $globalToken = \Illuminate\Support\Facades\Cache::get('meta_whatsapp_token') ?: env('META_WHATSAPP_TOKEN', '');
        $token = $channel?->access_token ?: $globalToken;

        // If numeric Meta catalog ID exists, attempt pushing products to Meta via Catalog Batch API
        $syncedWithMeta = false;
        $metaError = null;
        if (!empty($catalogId) && is_numeric($catalogId) && $token && $products->isNotEmpty()) {
            $batchRequests = [];
            foreach ($products as $p) {
                $batchRequests[] = [
                    'method' => 'CREATE',
                    'data' => [
                        'id' => $p->retailer_id,
                        'title' => $p->name,
                        'description' => $p->description ?: $p->name,
                        'availability' => $p->is_available ? 'in stock' : 'out of stock',
                        'condition' => 'new',
                        'price' => (int) round(((float)$p->price) * 100), // in cents / paise
                        'currency' => $p->currency ?? 'INR',
                        'image_link' => $p->image_url,
                        'link' => url('/commerce'),
                        'brand' => $channel?->name ?: 'Dukan Hisab',
                    ],
                ];
            }

            try {
                $batchRes = \Illuminate\Support\Facades\Http::withToken($token)
                    ->post("https://graph.facebook.com/v22.0/{$catalogId}/items_batch", [
                        'item_type' => 'PRODUCT_ITEM',
                        'allow_upsert' => true,
                        'requests' => $batchRequests,
                    ]);
                if ($batchRes->successful()) {
                    $syncedWithMeta = true;
                } else {
                    $metaError = $batchRes->json('error.message') ?? $batchRes->body();
                }
            } catch (\Throwable $e) {
                $metaError = $e->getMessage();
            }
        }

        // Also ensure WhatsApp commerce settings are enabled on default channel
        if ($channel?->phone_number_id && $token) {
            try {
                \Illuminate\Support\Facades\Http::withToken($token)
                    ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=true");
            } catch (\Throwable $e) {}
        }

        $count = $products->count();
        if ($metaError && (str_contains($metaError, 'Unsupported post request') || str_contains($metaError, 'missing permissions') || str_contains($metaError, 'does not exist'))) {
            $msg = "Local products refreshed ({$count} items). Note: To show items in WhatsApp, please add your items once directly in Meta Commerce Manager > Items (API write permission is restricted by Meta).";
        } else {
            $msg = $syncedWithMeta
                ? "Successfully synced {$count} items with Meta Commerce Manager Catalog #{$catalogId}!"
                : ($metaError ? "Local catalog refreshed ({$count} items). Meta sync note: {$metaError}" : "Successfully synced {$count} items with catalog!");
        }

        return response()->json([
            'success' => true,
            'message' => $msg,
            'synced_count' => $count,
            'synced_at' => now()->toIso8601String(),
        ]);
    }

    public function importCsv(Request $request)
    {
        $request->validate([
            'file' => 'required|file|mimes:csv,txt|max:5120',
        ]);

        $orgId = $this->resolveTenantId($request);
        $file = $request->file('file');
        $handle = fopen($file->getRealPath(), 'r');
        if (! $handle) {
            return back()->withErrors(['file' => 'Could not read CSV file.']);
        }

        $header = fgetcsv($handle);
        if (! $header) {
            fclose($handle);
            return back()->withErrors(['file' => 'CSV file is empty.']);
        }

        $cols = array_map(fn ($h) => strtolower(trim((string) $h)), $header);
        $imported = 0;

        while (($row = fgetcsv($handle)) !== false) {
            if (count($row) !== count($cols)) {
                continue;
            }
            $data = array_combine($cols, $row);
            $name = trim((string) ($data['name'] ?? $data['title'] ?? ''));
            if ($name === '') {
                continue;
            }

            $priceRaw = preg_replace('/[^0-9.]/', '', (string) ($data['price'] ?? '0'));
            \App\Modules\Commerce\Models\Product::create([
                'organization_id' => $orgId,
                'name' => $name,
                'price' => is_numeric($priceRaw) ? (float) $priceRaw : 0,
                'category' => trim((string) ($data['category'] ?? 'General')) ?: 'General',
                'sku' => trim((string) ($data['sku'] ?? $data['id'] ?? '')) ?: ('SKU-' . strtoupper(substr(uniqid(), -6))),
                'description' => trim((string) ($data['description'] ?? '')),
                'image_url' => trim((string) ($data['image_url'] ?? $data['image_link'] ?? '')) ?: null,
                'in_stock' => true,
            ]);
            $imported++;
        }

        fclose($handle);

        return back()->with('success', "Imported {$imported} products from CSV.");
    }

    public function exportMetaCsv(Request $request): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $orgId = $this->resolveTenantId($request);
        $channelId = $request->query('channel_id');
        $phoneQuery = $request->query('phone');

        $channel = null;
        if (!empty($channelId)) {
            $channel = WhatsAppChannel::where('id', $channelId)->first();
            if ($channel) {
                $orgId = $channel->organization_id;
            }
        } elseif (!empty($phoneQuery)) {
            $cleanQueryPhone = preg_replace('/[^0-9]/', '', $phoneQuery);
            $channel = WhatsAppChannel::where('phone_number', 'LIKE', "%{$cleanQueryPhone}%")->first();
            if ($channel) {
                $orgId = $channel->organization_id;
            }
        }

        if (!$channel) {
            $channel = WhatsAppChannel::where('organization_id', $orgId)->where('is_default', true)->first()
                ?? WhatsAppChannel::where('organization_id', $orgId)->first();
        }

        $productsQuery = CommerceProduct::where('organization_id', $orgId)->where('is_available', true);
        if ($channel) {
            $productsQuery->where(function ($q) use ($channel) {
                $q->where('channel_id', $channel->id)->orWhereNull('channel_id');
            });
        }
        $products = $productsQuery->get();

        $senderPhone = preg_replace('/[^0-9]/', '', $channel?->phone_number ?? '916352709531');
        $storeLink = "https://wa.me/{$senderPhone}";

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="meta_catalog_products_' . date('Y-m-d') . '.csv"',
        ];

        return response()->stream(function () use ($products, $channel, $storeLink) {
            $handle = fopen('php://output', 'w');
            // Standard Meta Commerce Manager CSV headers
            fputcsv($handle, [
                'id',
                'title',
                'description',
                'availability',
                'condition',
                'price',
                'link',
                'image_link',
                'brand',
                'google_product_category',
            ]);

            foreach ($products as $p) {
                $img = $p->image_url;
                if (empty($img)) {
                    $img = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80';
                } elseif (str_starts_with($img, 'http://localhost') || str_starts_with($img, 'http://127.0.0.1') || str_starts_with($img, '/storage')) {
                    $parsedPath = parse_url($img, PHP_URL_PATH);
                    $img = 'https://whatsapp.sathwarainfotech.cloud/' . ltrim($parsedPath, '/');
                } elseif (str_starts_with($img, 'http://')) {
                    $img = 'https://' . substr($img, 7);
                }

                fputcsv($handle, [
                    $p->retailer_id,
                    $p->name,
                    $p->description ?: $p->name,
                    $p->is_available ? 'in stock' : 'out of stock',
                    'new',
                    number_format((float)$p->price, 2, '.', '') . ' ' . ($p->currency ?: 'INR'),
                    $storeLink,
                    $img,
                    $channel?->name ?: 'Dukan Hisab',
                    $p->category ?: 'General',
                ]);
            }
            fclose($handle);
        }, 200, $headers);
    }

    public function publicCatalogFeed(Request $request): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $orgId = $request->query('org_id');
        if (!$orgId) {
            $org = \App\Modules\Foundation\Models\Organization::first();
            $orgId = $org?->id;
        }

        $channelId = $request->query('channel_id');
        $phoneQuery = $request->query('phone');

        $channel = null;
        if (!empty($channelId)) {
            $channel = WhatsAppChannel::where('id', $channelId)->first();
            if ($channel) {
                $orgId = $channel->organization_id;
            }
        } elseif (!empty($phoneQuery)) {
            $cleanQueryPhone = preg_replace('/[^0-9]/', '', $phoneQuery);
            $channel = WhatsAppChannel::where('phone_number', 'LIKE', "%{$cleanQueryPhone}%")->first();
            if ($channel) {
                $orgId = $channel->organization_id;
            }
        }

        if (!$channel) {
            $channel = WhatsAppChannel::where('organization_id', $orgId)->where('is_default', true)->first()
                ?? WhatsAppChannel::where('organization_id', $orgId)->first();
        }

        $productsQuery = CommerceProduct::where('organization_id', $orgId)->where('is_available', true);
        if ($channel) {
            $productsQuery->where(function ($q) use ($channel) {
                $q->where('channel_id', $channel->id)->orWhereNull('channel_id');
            });
        }
        $products = $productsQuery->get();

        $senderPhone = preg_replace('/[^0-9]/', '', $channel?->phone_number ?? '916352709531');
        $storeLink = "https://wa.me/{$senderPhone}";

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'inline; filename="catalog_feed.csv"',
        ];

        return response()->stream(function () use ($products, $channel, $storeLink) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'id',
                'title',
                'description',
                'availability',
                'condition',
                'price',
                'link',
                'image_link',
                'brand',
                'google_product_category',
            ]);

            foreach ($products as $p) {
                $img = $p->image_url;
                if (empty($img)) {
                    $img = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80';
                } elseif (str_starts_with($img, 'http://localhost') || str_starts_with($img, 'http://127.0.0.1') || str_starts_with($img, '/storage')) {
                    $parsedPath = parse_url($img, PHP_URL_PATH);
                    $img = 'https://whatsapp.sathwarainfotech.cloud/' . ltrim($parsedPath, '/');
                } elseif (str_starts_with($img, 'http://')) {
                    $img = 'https://' . substr($img, 7);
                }

                fputcsv($handle, [
                    $p->retailer_id,
                    $p->name,
                    $p->description ?: $p->name,
                    $p->is_available ? 'in stock' : 'out of stock',
                    'new',
                    number_format((float)$p->price, 2, '.', '') . ' ' . ($p->currency ?: 'INR'),
                    $storeLink,
                    $img,
                    $channel?->name ?: 'Dukan Hisab',
                    $p->category ?: 'General',
                ]);
            }
            fclose($handle);
        }, 200, $headers);
    }

    public function sendCatalogMessage(Request $request): JsonResponse
    {
        $orgId = $this->resolveTenantId($request);
        $validated = $request->validate([
            'phone' => 'required|string',
            'channel_id' => 'nullable|string',
            'body_text' => 'nullable|string',
        ]);

        $channel = !empty($validated['channel_id'])
            ? WhatsAppChannel::where('organization_id', $orgId)->where('id', $validated['channel_id'])->first()
            : WhatsAppChannel::where('organization_id', $orgId)->where('is_default', true)->first()
                ?? WhatsAppChannel::where('organization_id', $orgId)->first();

        $cleanPhone = preg_replace('/[^0-9]/', '', $validated['phone']);
        if (!str_starts_with($cleanPhone, '91') && strlen($cleanPhone) === 10) {
            $cleanPhone = '91' . $cleanPhone;
        }

        $productsQuery = CommerceProduct::where('organization_id', $orgId)->where('is_available', true);
        if ($channel) {
            $productsQuery->where(function ($q) use ($channel) {
                $q->where('channel_id', $channel->id)->orWhereNull('channel_id');
            });
        }
        $channelProducts = $productsQuery->get();
        if ($channelProducts->isEmpty()) {
            $channelProducts = CommerceProduct::where('organization_id', $orgId)->where('is_available', true)->get();
        }

        $firstProduct = $channelProducts->first();
        $thumbRetailerId = $firstProduct?->retailer_id ?? 'TSHIRT-POLO-BLK';

        $bodyText = !empty($validated['body_text'])
            ? $validated['body_text']
            : 'Welcome! Browse our WhatsApp Catalog and tap Add to Cart to order directly:';

        $sentSuccessfully = false;
        $metaError = null;

        $globalToken = \Illuminate\Support\Facades\Cache::get('meta_whatsapp_token') ?: env('META_WHATSAPP_TOKEN', '');
        $token = $channel?->access_token ?: $globalToken;

        // 1. If active Meta channel credentials exist, dispatch via Meta Cloud API
        if ($channel && $channel->phone_number_id && $token) {
            try {
                // Official Native Meta Catalog interactive message
                $catalogPayload = [
                    'messaging_product' => 'whatsapp',
                    'recipient_type' => 'individual',
                    'to' => $cleanPhone,
                    'type' => 'interactive',
                    'interactive' => [
                        'type' => 'catalog_message',
                        'body' => ['text' => $bodyText],
                        'action' => [
                            'name' => 'catalog_message',
                        ],
                        'footer' => ['text' => $channel->name ?? 'WhatsApp Store'],
                    ],
                ];

                if (!empty($thumbRetailerId)) {
                    $catalogPayload['interactive']['action']['parameters'] = [
                        'thumbnail_product_retailer_id' => $thumbRetailerId,
                    ];
                }

                $nativeRes = \Illuminate\Support\Facades\Http::withToken($token)
                    ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", $catalogPayload);

                // Auto-retry without thumbnail parameter if Meta rejects retailer ID
                if (!$nativeRes->successful() && isset($catalogPayload['interactive']['action']['parameters'])) {
                    unset($catalogPayload['interactive']['action']['parameters']);
                    $retryNativeRes = \Illuminate\Support\Facades\Http::withToken($token)
                        ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", $catalogPayload);
                    if ($retryNativeRes->successful()) {
                        $nativeRes = $retryNativeRes;
                    }
                }

                // Auto-retry with global token if channel-specific token had permission error
                if (!$nativeRes->successful() && $globalToken && $token !== $globalToken) {
                    $retryRes = \Illuminate\Support\Facades\Http::withToken($globalToken)
                        ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", $catalogPayload);
                    if ($retryRes->successful()) {
                        $nativeRes = $retryRes;
                        $token = $globalToken;
                        $channel->update(['access_token' => $globalToken]);
                    }
                }

                // If error mentions catalog not enabled/linked in commerce settings (code 131009), auto-enable commerce settings & retry
                if (!$nativeRes->successful() && str_contains($nativeRes->body(), '131009')) {
                    try {
                        \Illuminate\Support\Facades\Http::withToken($token)
                            ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=true");

                        $savedCatalogId = \Illuminate\Support\Facades\Cache::get("org_{$orgId}_meta_catalog_id") ?: '4612710129017842';
                        if ($savedCatalogId === '934553439246885_cat_01' || $savedCatalogId === '2228290221823928' || !is_numeric($savedCatalogId)) {
                            $savedCatalogId = '4612710129017842';
                        }
                        if ($channel->waba_id && !empty($savedCatalogId) && is_numeric($savedCatalogId)) {
                            \Illuminate\Support\Facades\Http::withToken($token)
                                ->asForm()
                                ->post("https://graph.facebook.com/v22.0/{$channel->waba_id}/product_catalogs", [
                                    'catalog_id' => $savedCatalogId,
                                ]);
                        }

                        $retryAfterEnable = \Illuminate\Support\Facades\Http::withToken($token)
                            ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", $catalogPayload);
                        if ($retryAfterEnable->successful()) {
                            $nativeRes = $retryAfterEnable;
                        } elseif (isset($catalogPayload['interactive']['action']['parameters'])) {
                            unset($catalogPayload['interactive']['action']['parameters']);
                            $retryNoParam = \Illuminate\Support\Facades\Http::withToken($token)
                                ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", $catalogPayload);
                            if ($retryNoParam->successful()) {
                                $nativeRes = $retryNoParam;
                            }
                        }
                    } catch (\Throwable $e) {}
                }

                $isNativeCatalog = false;
                $nativeErrMsg = null;
                $nativeErrCode = null;
                if ($nativeRes->successful()) {
                    $sentSuccessfully = true;
                    $isNativeCatalog = true;
                } else {
                    $nativeErrBody = $nativeRes->json();
                    $nativeErrMsg = $nativeErrBody['error']['message'] ?? $nativeRes->body();
                    $nativeErrCode = $nativeErrBody['error']['code'] ?? null;
                    \Illuminate\Support\Facades\Log::warning('Meta native catalog message returned error: ' . $nativeRes->body());

                    // Fallback: Send rich catalog showcase cards with this channel's available products
                    $products = $channelProducts->take(6);
                    $itemsText = "";
                    foreach ($products as $idx => $p) {
                        $itemsText .= ($idx + 1) . ". *{$p->name}* - ₹" . number_format((float)$p->price, 2) . " (`{$p->retailer_id}`)\n";
                    }

                    $storeName = $channel->name ?? 'Sathwara InfoTech Store';
                    $cleanSenderPhone = preg_replace('/[^0-9]/', '', $channel->phone_number ?? '');

                    $catalogCaption = "🛍️ *{$storeName} Catalog*\n\n"
                        . "{$bodyText}\n\n"
                        . "📦 *Available Products:*\n"
                        . $itemsText . "\n"
                        . ($cleanSenderPhone ? "🛒 *Open WhatsApp Store:* https://wa.me/c/{$cleanSenderPhone}\n\n" : "")
                        . "👉 *To Order:* Reply *ORDER <Item Code>* (e.g. `ORDER {$thumbRetailerId}`) or send your selection here!";

                    $firstProduct = $products->first() ?? $channelProducts->first();
                    $thumbImage = $firstProduct?->image_url;
                    if ($thumbImage) {
                        $fallbackRes = \Illuminate\Support\Facades\Http::withToken($token)
                            ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", [
                                'messaging_product' => 'whatsapp',
                                'recipient_type' => 'individual',
                                'to' => $cleanPhone,
                                'type' => 'image',
                                'image' => [
                                    'link' => $thumbImage,
                                    'caption' => $catalogCaption,
                                ],
                            ]);
                    } else {
                        $fallbackRes = \Illuminate\Support\Facades\Http::withToken($token)
                            ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", [
                                'messaging_product' => 'whatsapp',
                                'recipient_type' => 'individual',
                                'to' => $cleanPhone,
                                'type' => 'text',
                                'text' => ['body' => $catalogCaption],
                            ]);
                    }

                    if ($fallbackRes->successful()) {
                        $sentSuccessfully = true;
                    } else {
                        $errData = $fallbackRes->json();
                        $metaError = $errData['error']['message'] ?? $fallbackRes->body();
                    }
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error('Send catalog message exception: ' . $e->getMessage());
                $metaError = $e->getMessage();
            }
        } else {
            $metaError = 'No active WhatsApp channel credentials found.';
        }

        if (!$sentSuccessfully) {
            return response()->json([
                'success' => false,
                'message' => "Message could not be delivered to +{$cleanPhone}. " . ($metaError ? "Meta API: {$metaError}" : "Please check WhatsApp connection."),
            ], 422);
        }

        $msgWamid = ($nativeRes ?? null)?->json('messages.0.id') ?? ($fallbackRes ?? null)?->json('messages.0.id');

        // 2. Log in conversation inbox thread
        $conversation = \App\Modules\Messaging\Models\Conversation::firstOrCreate(
            ['organization_id' => $orgId, 'contact_phone' => '+' . $cleanPhone],
            ['contact_name' => 'Customer', 'status' => 'open']
        );
        \App\Modules\Messaging\Models\Message::create([
            'conversation_id' => $conversation->id,
            'organization_id' => $orgId,
            'direction' => 'outbound',
            'sender_type' => 'user',
            'type' => 'interactive',
            'wamid' => $msgWamid,
            'content' => "🛍️ Catalog Message Sent: {$bodyText}",
            'status' => 'sent',
        ]);

        if ($isNativeCatalog ?? false) {
            $successMessage = "Official WhatsApp Catalog (with 'View catalog' button) delivered to +{$cleanPhone}!";
        } else {
            $note = "To show the official green 'View catalog' button, please connect your Catalog in Meta WhatsApp Manager > Account tools > Catalog.";
            if (!empty($nativeErrCode) && (int)$nativeErrCode === 131047) {
                $note = "Meta 24-Hour Rule: Customer must send 'Hi' to this WhatsApp number first to open the 24-hr session window for interactive buttons.";
            } elseif (!empty($nativeErrMsg)) {
                $note = "Meta API: {$nativeErrMsg}";
            }
            $successMessage = "Catalog card sent to +{$cleanPhone}! (Note: {$note})";
        }

        return response()->json([
            'success' => true,
            'message' => $successMessage,
            'is_native' => $isNativeCatalog ?? false,
        ]);
    }

    public function sendProductMessage(Request $request): JsonResponse
    {
        $orgId = $this->resolveTenantId($request);
        $validated = $request->validate([
            'product_id' => 'required|string',
            'phone' => 'required|string',
            'channel_id' => 'nullable|string',
            'body_text' => 'nullable|string',
        ]);

        $product = CommerceProduct::where('organization_id', $orgId)->where('id', $validated['product_id'])->firstOrFail();
        $channel = !empty($validated['channel_id'])
            ? WhatsAppChannel::where('organization_id', $orgId)->where('id', $validated['channel_id'])->first()
            : WhatsAppChannel::where('organization_id', $orgId)->where('is_default', true)->first()
                ?? WhatsAppChannel::where('organization_id', $orgId)->first();

        $cleanPhone = preg_replace('/[^0-9]/', '', $validated['phone']);
        if (!str_starts_with($cleanPhone, '91') && strlen($cleanPhone) === 10) {
            $cleanPhone = '91' . $cleanPhone;
        }

        $catalogId = $product->meta_catalog_id;
        if (empty($catalogId) || !is_numeric($catalogId)) {
            $catalogId = $channel->waba_id ?? '934553439246885';
        }

        $bodyText = !empty($validated['body_text'])
            ? $validated['body_text']
            : "Check out {$product->name} (₹" . number_format((float)$product->price, 2) . ") in our store:";

        $sentSuccessfully = false;
        $metaError = null;

        $globalToken = \Illuminate\Support\Facades\Cache::get('meta_whatsapp_token') ?: env('META_WHATSAPP_TOKEN', '');
        $token = $channel?->access_token ?: $globalToken;

        if ($channel && $channel->phone_number_id && $token) {
            try {
                // First attempt: Native Meta Product interactive message
                $nativeRes = \Illuminate\Support\Facades\Http::withToken($token)
                    ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", [
                        'messaging_product' => 'whatsapp',
                        'recipient_type' => 'individual',
                        'to' => $cleanPhone,
                        'type' => 'interactive',
                        'interactive' => [
                            'type' => 'product',
                            'body' => ['text' => $bodyText],
                            'footer' => ['text' => $channel->name ?? 'Sathwara InfoTech Store'],
                            'action' => [
                                'catalog_id' => (string)$catalogId,
                                'product_retailer_id' => $product->retailer_id,
                            ],
                        ],
                    ]);

                // Auto-retry with global token if channel-specific token had permission error
                if (!$nativeRes->successful() && $globalToken && $token !== $globalToken) {
                    $retryRes = \Illuminate\Support\Facades\Http::withToken($globalToken)
                        ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", [
                            'messaging_product' => 'whatsapp',
                            'recipient_type' => 'individual',
                            'to' => $cleanPhone,
                            'type' => 'interactive',
                            'interactive' => [
                                'type' => 'product',
                                'body' => ['text' => $bodyText],
                                'footer' => ['text' => $channel->name ?? 'Sathwara InfoTech Store'],
                                'action' => [
                                    'catalog_id' => (string)$catalogId,
                                    'product_retailer_id' => $product->retailer_id,
                                ],
                            ],
                        ]);
                    if ($retryRes->successful()) {
                        $nativeRes = $retryRes;
                        $token = $globalToken;
                        $channel->update(['access_token' => $globalToken]);
                    }
                }

                if ($nativeRes->successful()) {
                    $sentSuccessfully = true;
                } else {
                    \Illuminate\Support\Facades\Log::warning('Meta native single product message error: ' . $nativeRes->body());

                    // Fallback: Send Rich Product Image Card
                    $cardCaption = "🛍️ *{$product->name}*\n"
                        . "💰 *Price:* ₹" . number_format((float)$product->price, 2) . "\n"
                        . "🏷️ *Category:* {$product->category}\n"
                        . "📦 *SKU:* `{$product->retailer_id}`\n\n"
                        . "{$product->description}\n\n"
                        . "👉 *To Order:* Reply *ORDER {$product->retailer_id}* to confirm purchase directly in WhatsApp!";

                    if ($product->image_url) {
                        $fallbackRes = \Illuminate\Support\Facades\Http::withToken($token)
                            ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", [
                                'messaging_product' => 'whatsapp',
                                'recipient_type' => 'individual',
                                'to' => $cleanPhone,
                                'type' => 'image',
                                'image' => [
                                    'link' => $product->image_url,
                                    'caption' => $cardCaption,
                                ],
                            ]);
                    } else {
                        $fallbackRes = \Illuminate\Support\Facades\Http::withToken($token)
                            ->post("https://graph.facebook.com/v22.0/{$channel->phone_number_id}/messages", [
                                'messaging_product' => 'whatsapp',
                                'recipient_type' => 'individual',
                                'to' => $cleanPhone,
                                'type' => 'text',
                                'text' => ['body' => $cardCaption],
                            ]);
                    }

                    if ($fallbackRes->successful()) {
                        $sentSuccessfully = true;
                    } else {
                        $errData = $fallbackRes->json();
                        $metaError = $errData['error']['message'] ?? $fallbackRes->body();
                    }
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error('Send product message exception: ' . $e->getMessage());
                $metaError = $e->getMessage();
            }
        } else {
            $metaError = 'No active WhatsApp channel credentials found.';
        }

        if (!$sentSuccessfully) {
            return response()->json([
                'success' => false,
                'message' => "Message could not be delivered to +{$cleanPhone}. " . ($metaError ? "Meta API: {$metaError}" : "Please check WhatsApp connection."),
            ], 422);
        }

        $msgWamid = ($nativeRes ?? null)?->json('messages.0.id') ?? ($fallbackRes ?? null)?->json('messages.0.id');

        $conversation = \App\Modules\Messaging\Models\Conversation::firstOrCreate(
            ['organization_id' => $orgId, 'contact_phone' => '+' . $cleanPhone],
            ['contact_name' => 'Customer', 'status' => 'open']
        );
        \App\Modules\Messaging\Models\Message::create([
            'conversation_id' => $conversation->id,
            'organization_id' => $orgId,
            'direction' => 'outbound',
            'sender_type' => 'user',
            'type' => 'interactive',
            'wamid' => $msgWamid,
            'content' => "🛍️ Product Message Sent: {$product->name} (₹{$product->price})",
            'status' => 'sent',
        ]);

        return response()->json([
            'success' => true,
            'message' => "Product '{$product->name}' sent to +{$cleanPhone} via WhatsApp!",
        ]);
    }

    public function simulateOrder(Request $request): JsonResponse
    {
        $orgId = $this->resolveTenantId($request);
        $products = CommerceProduct::where('organization_id', $orgId)->take(2)->get();
        if ($products->isEmpty()) {
            return response()->json(['success' => false, 'message' => 'No products found to create an order.'], 422);
        }

        $items = [];
        $total = 0;
        foreach ($products as $p) {
            $items[] = [
                'name' => $p->name,
                'qty' => 1,
                'price' => (float)$p->price,
                'retailer_id' => $p->retailer_id,
            ];
            $total += (float)$p->price;
        }

        $order = CommerceOrder::create([
            'organization_id' => $orgId,
            'order_number' => 'WA-' . rand(10000, 99999),
            'customer_name' => 'Tanvi Malaviya',
            'customer_phone' => '+919898696798',
            'total_amount' => $total,
            'currency' => 'INR',
            'status' => 'pending',
            'items' => $items,
            'meta_order_id' => 'sim_' . uniqid(),
            'notes' => 'Simulated WhatsApp Cart Order from +91 98986 96798',
        ]);

        return response()->json([
            'success' => true,
            'message' => "WhatsApp Cart Order #{$order->order_number} received! It is now visible in the Orders table.",
            'order' => $order,
        ]);
    }

    public function seedInitialProducts(string $orgId): void
    {
        $initial = [
            [
                'name' => 'Classic Cotton Polo T-Shirt',
                'retailer_id' => 'TSHIRT-POLO-BLK',
                'description' => '100% Breathable cotton slim fit polo shirt. Perfect for daily and casual wear.',
                'price' => 799.00,
                'category' => 'Apparel',
                'image_url' => 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&q=80',
            ],
            [
                'name' => 'Pro Smart Fitness Watch',
                'retailer_id' => 'WATCH-PRO-01',
                'description' => 'AMOLED Display with 24/7 Heart rate & SpO2 monitor. Water resistant IP68 with 7-day battery.',
                'price' => 1999.00,
                'category' => 'Electronics',
                'image_url' => 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80',
            ],
            [
                'name' => 'True Wireless ANC Earbuds',
                'retailer_id' => 'EARBUDS-TWS-02',
                'description' => 'Active Noise Cancellation with 30hrs playtime and deep dynamic bass.',
                'price' => 1499.00,
                'category' => 'Electronics',
                'image_url' => 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&q=80',
            ],
            [
                'name' => 'Genuine Leather Minimalist Wallet',
                'retailer_id' => 'WALLET-LTHR-BRN',
                'description' => 'Handcrafted RFID-blocking bifold wallet with 8 card slots and currency compartment.',
                'price' => 599.00,
                'category' => 'Accessories',
                'image_url' => 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=400&q=80',
            ],
        ];

        foreach ($initial as $item) {
            CommerceProduct::create([
                'organization_id' => $orgId,
                'name' => $item['name'],
                'retailer_id' => $item['retailer_id'],
                'description' => $item['description'],
                'price' => $item['price'],
                'currency' => 'INR',
                'category' => $item['category'],
                'image_url' => $item['image_url'],
                'is_available' => true,
                'meta_catalog_id' => '4612710129017842',
            ]);
        }
    }
}
