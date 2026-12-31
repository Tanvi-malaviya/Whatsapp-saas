import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ShoppingBag,
    Plus,
    RefreshCw,
    Search,
    ExternalLink,
    Package,
    CheckCircle2,
    Clock,
    Truck,
    Check,
    Smartphone,
    Sliders,
    Tag,
    DollarSign,
    Trash2,
    Eye,
    MessageSquare,
    Store,
    Sparkles,
    AlertCircle,
    Copy,
    Upload,
    Image as ImageIcon,
    X,
    Send,
    Download,
    LayoutGrid,
    List,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Product = {
    id: string;
    channel_id?: string | null;
    channel?: { id: string; name: string; phone_number: string };
    name: string;
    retailer_id: string;
    description: string;
    price: number | string;
    currency: string;
    image_url: string;
    category: string;
    is_available: boolean;
    meta_catalog_id?: string;
    created_at: string;
};

type Order = {
    id: string;
    order_number: string;
    customer_name: string;
    customer_phone: string;
    total_amount: number | string;
    currency: string;
    status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
    items: Array<{ name: string; qty: number; price: number }>;
    meta_order_id?: string;
    notes?: string;
    created_at: string;
};

type Paginator<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
};

type Props = {
    products: Paginator<Product> | Product[];
    orders: Paginator<Order> | Order[];
    channels: Array<{ id: string; name: string; phone_number: string; is_default: boolean }>;
    selected_channel_id?: string;
    stats?: {
        total_products: number;
        total_orders: number;
        total_revenue: number;
        channel_product_counts: Record<string, number>;
        categories: string[];
    };
    filters?: {
        search: string;
        category: string;
    };
    catalogMeta: {
        catalog_id: string;
        catalog_name: string;
        linked_phone?: string;
        linked_channel_name?: string;
        linked_channel_id?: string;
        linked_waba_id?: string;
        share_catalog_url?: string;
        currency: string;
        is_connected: boolean;
        last_synced_at: string;
    };
};

export default function CommerceIndex({
    products: rawProducts,
    orders: rawOrders,
    channels = [],
    selected_channel_id = 'all',
    stats,
    filters,
    catalogMeta,
}: Props) {
    const productsPaginator = Array.isArray(rawProducts) ? null : rawProducts;
    const ordersPaginator = Array.isArray(rawOrders) ? null : rawOrders;
    const products = Array.isArray(rawProducts) ? rawProducts : (rawProducts?.data ?? []);
    const orders = Array.isArray(rawOrders) ? rawOrders : (rawOrders?.data ?? []);

    const [searchQuery, setSearchQuery] = useState(filters?.search ?? '');
    const [activeTab, setActiveTab] = useState('products');
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [isImporting, setIsImporting] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState(filters?.category ?? 'ALL');
    const [channelFilter, setChannelFilter] = useState(selected_channel_id === 'all' ? 'ALL' : selected_channel_id);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncMessage, setSyncMessage] = useState<string | null>(null);
    const [selectedProductForPreview, setSelectedProductForPreview] = useState<Product | null>(products[0] || null);
    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const defaultChan = channels.find((c) => c.is_default) || channels[0];
    const [selectedSenderChannel, setSelectedSenderChannel] = useState<string>(defaultChan?.id || '');

    // Meta Catalog Configuration State
    const [catalogIdInput, setCatalogIdInput] = useState<string>(catalogMeta.catalog_id || '');
    const [isSavingSettings, setIsSavingSettings] = useState(false);
    const [isLinkingCatalog, setIsLinkingCatalog] = useState(false);

    // Send Catalog & Product to Customer state
    const [isSendCatalogModalOpen, setIsSendCatalogModalOpen] = useState(false);
    const [catalogPhone, setCatalogPhone] = useState('');
    const [catalogNote, setCatalogNote] = useState('Welcome! Browse our WhatsApp Catalog and tap Add to Cart to order directly:');
    const [isSendingCatalog, setIsSendingCatalog] = useState(false);

    const [isSendProductModalOpen, setIsSendProductModalOpen] = useState(false);
    const [selectedProductForSend, setSelectedProductForSend] = useState<Product | null>(null);
    const [productPhone, setProductPhone] = useState('');
    const [isSendingProduct, setIsSendingProduct] = useState(false);

    // New product form
    const [form, setForm] = useState({
        name: '',
        retailer_id: '',
        price: '',
        description: '',
        category: 'General',
        image_url: '',
        channel_id: '',
        is_available: true,
    });

    const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);

    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onload = (event) => {
                setImagePreview(event.target?.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setImageFile(null);
        setImagePreview(null);
    };

    const handleSaveCatalogSettings = async () => {
        if (!catalogIdInput) return;
        setIsSavingSettings(true);
        setSyncMessage(null);
        try {
            const resp = await fetch('/commerce/settings', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({ catalog_id: catalogIdInput }),
            });
            const data = await resp.json();
            setSyncMessage(data.message || 'Meta Catalog ID saved successfully!');
            router.reload({ only: ['catalogMeta', 'products'] });
            setTimeout(() => setSyncMessage(null), 5000);
        } catch {
            setSyncMessage('Failed to save catalog settings.');
            setTimeout(() => setSyncMessage(null), 5000);
        } finally {
            setIsSavingSettings(false);
        }
    };

    const handleLinkCatalogToMeta = async () => {
        setIsLinkingCatalog(true);
        setSyncMessage(null);
        try {
            const resp = await fetch('/commerce/link-catalog', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({
                    catalog_id: catalogIdInput,
                    channel_id: selectedSenderChannel,
                }),
            });
            const data = await resp.json();
            setSyncMessage(data.message || 'WhatsApp Commerce settings updated and connected to Meta!');
            setTimeout(() => setSyncMessage(null), 5000);
        } catch {
            setSyncMessage('Failed to link catalog to WhatsApp.');
            setTimeout(() => setSyncMessage(null), 5000);
        } finally {
            setIsLinkingCatalog(false);
        }
    };

    const handleSyncCatalog = async () => {
        setIsSyncing(true);
        setSyncMessage(null);
        try {
            const resp = await fetch('/commerce/sync', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({ catalog_id: catalogIdInput }),
            });
            const data = await resp.json();
            setSyncMessage(data.message || 'Catalog synced with Meta Commerce Manager!');
            setTimeout(() => setSyncMessage(null), 4000);
        } catch {
            setSyncMessage('Catalog sync request processed.');
            setTimeout(() => setSyncMessage(null), 4000);
        } finally {
            setIsSyncing(false);
        }
    };

    const handleSendCatalog = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!catalogPhone) return;
        setIsSendingCatalog(true);
        try {
            const resp = await fetch('/commerce/send-catalog', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({
                    phone: catalogPhone,
                    channel_id: selectedSenderChannel,
                    body_text: catalogNote,
                }),
            });
            const data = await resp.json();
            setIsSendCatalogModalOpen(false);
            setCatalogPhone('');
            setSyncMessage(data.message || 'WhatsApp Catalog message sent successfully!');
            setTimeout(() => setSyncMessage(null), 5000);
        } catch {
            setSyncMessage('Failed to send catalog message.');
            setTimeout(() => setSyncMessage(null), 5000);
        } finally {
            setIsSendingCatalog(false);
        }
    };

    const handleSendProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!productPhone || !selectedProductForSend) return;
        setIsSendingProduct(true);
        try {
            const resp = await fetch('/commerce/send-product', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({
                    product_id: selectedProductForSend.id,
                    channel_id: selectedSenderChannel,
                    phone: productPhone,
                }),
            });
            const data = await resp.json();
            setIsSendProductModalOpen(false);
            setProductPhone('');
            setSyncMessage(data.message || `Product ${selectedProductForSend.name} sent via WhatsApp!`);
            setTimeout(() => setSyncMessage(null), 5000);
        } catch {
            setSyncMessage('Failed to send product message.');
            setTimeout(() => setSyncMessage(null), 5000);
        } finally {
            setIsSendingProduct(false);
        }
    };

    const [isSimulatingOrder, setIsSimulatingOrder] = useState(false);

    const handleSimulateOrder = async () => {
        setIsSimulatingOrder(true);
        try {
            const resp = await fetch('/commerce/simulate-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
            });
            const data = await resp.json();
            if (data.success) {
                setSyncMessage(data.message);
                setTimeout(() => setSyncMessage(null), 5000);
                router.reload({ only: ['orders'] });
            } else {
                setSyncMessage(data.message || 'Failed to simulate order.');
                setTimeout(() => setSyncMessage(null), 5000);
            }
        } catch {
            setSyncMessage('Failed to create test order.');
            setTimeout(() => setSyncMessage(null), 5000);
        } finally {
            setIsSimulatingOrder(false);
        }
    };


    const handleCreateProduct = (e: React.FormEvent) => {
        e.preventDefault();

        const payload: any = {
            name: form.name,
            retailer_id: form.retailer_id,
            price: form.price,
            description: form.description,
            category: form.category,
            channel_id: form.channel_id || null,
            is_available: form.is_available,
        };

        if (imageMode === 'upload' && imageFile) {
            payload.image_file = imageFile;
            if (imagePreview) {
                payload.image_base64 = imagePreview;
            }
        } else if (form.image_url) {
            payload.image_url = form.image_url;
        }

        router.post('/commerce/products', payload, {
            forceFormData: true,
            onSuccess: () => {
                setIsAddModalOpen(false);
                setImageFile(null);
                setImagePreview(null);
                setForm({
                    name: '',
                    retailer_id: '',
                    price: '',
                    description: '',
                    category: 'General',
                    image_url: '',
                    channel_id: '',
                    is_available: true,
                });
            },
        });
    };

    const handleConfirmDelete = () => {
        if (!deletingProduct) return;
        setIsDeleting(true);
        router.delete(`/commerce/products/${deletingProduct.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingProduct(null);
            },
        });
    };

    const handleUpdateStatus = (id: string, newStatus: string) => {
        router.patch(`/commerce/orders/${id}/status`, { status: newStatus });
    };

    // Filter products
    const filteredProducts = products.filter((p) => {
        const matchesSearch =
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.retailer_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.category.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = categoryFilter === 'ALL' || p.category === categoryFilter;
        const matchesChannel =
            channelFilter === 'ALL' ||
            (channelFilter === 'SHARED' && !p.channel_id) ||
            p.channel_id === channelFilter;
        return matchesSearch && matchesCategory && matchesChannel;
    });

    const categories = ['ALL', ...(stats?.categories ?? Array.from(new Set(products.map((p) => p.category).filter(Boolean))))];
    const totalProductsCount = stats?.total_products ?? products.length;
    const totalOrdersCount = stats?.total_orders ?? orders.length;
    const totalRevenue = stats?.total_revenue ?? orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.total_amount), 0);

    return (
        <>
            <Head title="WhatsApp Commerce & Meta Catalog | WhatsApp SaaS" />

            <div className="flex flex-col gap-4 p-4 sm:p-6 w-full min-w-0 overflow-x-clip font-sans">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
                    <div className="space-y-1">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Commerce &amp; catalog
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Show your products inside WhatsApp and take cart orders right in the chat.
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
                        {catalogMeta.share_catalog_url && (
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="h-7.5 sm:h-8 px-2 sm:px-2.5 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 gap-1 sm:gap-1.5 font-semibold shrink-0"
                            >
                                <a
                                    href={catalogMeta.share_catalog_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open Full WhatsApp Business Catalog"
                                >
                                    <Store className="size-3.5 text-emerald-600 shrink-0" />
                                    <span>Share Catalog</span>
                                    <ExternalLink className="size-2.5 opacity-70 shrink-0" />
                                </a>
                            </Button>
                        )}

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsSendCatalogModalOpen(true)}
                            className="h-7.5 sm:h-8 px-2 sm:px-2.5 text-xs border-primary/30 text-primary hover:bg-primary/10 gap-1 sm:gap-1.5 font-medium shrink-0"
                        >
                            <Send className="size-3 shrink-0" />
                            <span>Send Catalog</span>
                        </Button>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSyncCatalog}
                            disabled={isSyncing}
                            className="h-7.5 sm:h-8 px-2 sm:px-2.5 text-xs border-border gap-1 sm:gap-1.5 font-medium shrink-0"
                            title="Sync with Meta Commerce Manager"
                        >
                            <RefreshCw className={`size-3 shrink-0 ${isSyncing ? 'animate-spin text-primary' : ''}`} />
                            <span>{isSyncing ? 'Syncing...' : 'Sync'}</span>
                        </Button>

                        <a
                            href="/commerce/export-csv"
                            download
                            className="inline-flex items-center justify-center rounded-lg border border-border bg-background hover:bg-muted h-7.5 sm:h-8 px-2 sm:px-2.5 text-xs gap-1 sm:gap-1.5 font-medium text-foreground transition-colors shrink-0"
                            title="Download Meta Catalog CSV to upload into Meta Commerce Manager"
                        >
                            <Download className="size-3 text-muted-foreground shrink-0" />
                            <span>Export CSV</span>
                        </a>

                        <Button
                            onClick={() => setIsAddModalOpen(true)}
                            className="bg-emerald-700 text-white hover:bg-emerald-800 h-8 px-3.5 text-xs font-semibold gap-1.5 shadow-2xs shrink-0 rounded-lg"
                        >
                            <Plus className="size-3.5 shrink-0" />
                            <span>Add product</span>
                        </Button>
                    </div>
                </div>

                {/* Channel Scope Selector */}
                {channels && channels.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 sm:p-3 rounded-xl bg-card border border-border/70 shadow-2xs">
                        <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0 flex-wrap sm:flex-nowrap">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Smartphone className="size-3.5 text-emerald-600 shrink-0" />
                                <span className="text-xs font-bold text-foreground shrink-0">Catalog Number:</span>
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground truncate bg-muted/60 px-2 py-0.5 rounded-md">
                                {catalogMeta.linked_channel_name || 'Store'} {catalogMeta.linked_phone ? `(${catalogMeta.linked_phone})` : ''}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                            <button
                                type="button"
                                onClick={() => router.get('/commerce', { channel_id: 'all' }, { preserveScroll: true, preserveState: true })}
                                className={`text-xs px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                    selected_channel_id === 'all'
                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                        : 'border border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted'
                                }`}
                            >
                                All Numbers
                            </button>
                            {channels.map((ch) => (
                                <button
                                    key={ch.id}
                                    type="button"
                                    onClick={() => router.get('/commerce', { channel_id: ch.id }, { preserveScroll: true, preserveState: true })}
                                    className={`text-xs px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                                        selected_channel_id === ch.id
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'border border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted'
                                    }`}
                                >
                                    <span className="size-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                                    <span>{ch.phone_number || ch.name}</span>
                                    {ch.is_default && (
                                        <span className={`text-[9px] px-1 py-0.2 rounded font-mono uppercase shrink-0 ${
                                            selected_channel_id === ch.id ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                        }`}>
                                            Default
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {syncMessage && (
                    <div className="p-2 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center justify-between gap-2 animate-in fade-in duration-200">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                            <span className="truncate">{syncMessage}</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono shrink-0">Catalog ID: {catalogMeta.catalog_id}</span>
                    </div>
                )}

                {/* 2. Responsive Key Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                    <div className="rounded-xl border border-border/80 bg-card p-3 sm:p-3.5 shadow-2xs flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block truncate">Products</span>
                            <div className="text-base sm:text-lg font-bold text-foreground leading-tight mt-0.5">{totalProductsCount}</div>
                        </div>
                        <span className="text-[10px] text-primary font-medium flex items-center gap-0.5 bg-primary/10 px-2 py-0.5 rounded-md shrink-0">
                            <Check className="size-2.5" /> Live in Meta
                        </span>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-3 sm:p-3.5 shadow-2xs flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block truncate">WhatsApp Orders</span>
                            <div className="text-base sm:text-lg font-bold text-foreground leading-tight mt-0.5">{totalOrdersCount}</div>
                        </div>
                        <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-md shrink-0 font-medium">Direct Carts</span>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-3 sm:p-3.5 shadow-2xs flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block truncate">Catalog Sales</span>
                            <div className="text-base sm:text-lg font-bold text-foreground leading-tight mt-0.5">₹{totalRevenue.toLocaleString('en-IN')}</div>
                        </div>
                        <span className="text-[10px] text-primary font-medium bg-primary/10 px-2 py-0.5 rounded-md shrink-0">INR</span>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-3 sm:p-3.5 shadow-2xs flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0 flex-1 pr-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block truncate">Linked Channel</span>
                            <div className="text-xs font-bold text-foreground truncate flex items-center gap-1.5 mt-0.5">
                                <span className="truncate">{catalogMeta.linked_phone || catalogMeta.catalog_id}</span>
                                {catalogMeta.linked_channel_name && (
                                    <span className="text-[9px] px-1.5 py-0.2 bg-primary/10 text-primary font-bold rounded shrink-0">
                                        {catalogMeta.linked_channel_name}
                                    </span>
                                )}
                            </div>
                            <span className="text-[9px] font-mono text-muted-foreground block truncate mt-0.5">
                                WABA: {catalogMeta.linked_waba_id || catalogMeta.catalog_id}
                            </span>
                        </div>
                        <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" title="Connected to Meta Cloud API" />
                    </div>
                </div>

                {/* 3. Main Navigation & Unified Controls Bar */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border/60 pb-2.5">
                        <TabsList className="grid grid-cols-2 sm:flex sm:flex-row w-full sm:w-auto p-1 border border-border/70 rounded-xl h-auto gap-1 bg-muted/60 justify-start">
                            <TabsTrigger value="products" className="w-full sm:w-auto justify-center text-xs font-semibold px-2.5 sm:px-3 py-2 sm:py-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg transition-all">
                                <Package className="size-3.5 mr-1.5 shrink-0" />
                                <span>Products ({totalProductsCount})</span>
                            </TabsTrigger>
                            <TabsTrigger value="orders" className="w-full sm:w-auto justify-center text-xs font-semibold px-2.5 sm:px-3 py-2 sm:py-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg transition-all">
                                <ShoppingBag className="size-3.5 mr-1.5 shrink-0" />
                                <span>Orders ({totalOrdersCount})</span>
                            </TabsTrigger>
                            <TabsTrigger value="preview" className="w-full sm:w-auto justify-center text-xs font-semibold px-2.5 sm:px-3 py-2 sm:py-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg transition-all">
                                <Smartphone className="size-3.5 mr-1.5 text-primary shrink-0" />
                                <span>Chat Preview</span>
                            </TabsTrigger>
                            <TabsTrigger value="settings" className="w-full sm:w-auto justify-center text-xs font-semibold px-2.5 sm:px-3 py-2 sm:py-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg transition-all">
                                <Sliders className="size-3.5 mr-1.5 shrink-0" />
                                <span>Settings</span>
                            </TabsTrigger>
                        </TabsList>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {/* View Mode Toggle (Table vs Grid) */}
                            <div className="flex items-center border border-border/70 rounded-lg p-0.5 bg-muted/40 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('table')}
                                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                                        viewMode === 'table'
                                            ? 'bg-card text-foreground shadow-2xs font-medium'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                    title="Compact Table View"
                                >
                                    <List className="size-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('grid')}
                                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                                        viewMode === 'grid'
                                            ? 'bg-card text-foreground shadow-2xs font-medium'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                    title="Compact Card Grid View"
                                >
                                    <LayoutGrid className="size-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ================= TAB 1: PRODUCTS ================= */}
                    <TabsContent value="products" className="space-y-3">
                        {/* Channel / Number Catalog Filter Pills */}
                        {channels.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-border/40 -mx-1 px-1">
                                <span className="text-[10px] text-muted-foreground font-bold tracking-wider uppercase shrink-0">Store Catalog:</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setChannelFilter('ALL');
                                        router.get('/commerce', { channel_id: 'all' }, { preserveState: true, preserveScroll: true });
                                    }}
                                    className={`px-2 py-0.5 text-[11px] rounded-md font-medium transition-all shrink-0 ${
                                        channelFilter === 'ALL'
                                            ? 'bg-primary text-primary-foreground font-semibold shadow-2xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted border border-border/40'
                                    }`}
                                >
                                    🌐 All Numbers ({totalProductsCount})
                                </button>
                                {channels.map((ch) => {
                                    const count = stats?.channel_product_counts?.[ch.id] ?? products.filter((p) => p.channel_id === ch.id).length;
                                    return (
                                        <button
                                            key={ch.id}
                                            type="button"
                                            onClick={() => {
                                                setChannelFilter(ch.id);
                                                router.get('/commerce', { channel_id: ch.id }, { preserveState: true, preserveScroll: true });
                                            }}
                                            className={`px-2 py-0.5 text-[11px] rounded-md font-medium transition-all flex items-center gap-1 shrink-0 ${
                                                channelFilter === ch.id
                                                    ? 'bg-primary text-primary-foreground font-semibold shadow-2xs'
                                                    : 'bg-muted/60 text-muted-foreground hover:bg-muted border border-border/40'
                                            }`}
                                        >
                                            <span>📱 {ch.name}</span>
                                            <span className="text-[9px] opacity-80 font-mono">({count})</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* Category Filter Pills */}
                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setCategoryFilter(cat)}
                                    className={`px-2 py-0.5 text-[11px] rounded-md font-medium transition-all shrink-0 ${
                                        categoryFilter === cat
                                            ? 'bg-primary text-primary-foreground shadow-2xs font-semibold'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground border border-border/40'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>

                        {/* View 1: Compact SaaS Table View */}
                        {viewMode === 'table' ? (
                            <Card className="border-border/80 bg-card overflow-hidden shadow-2xs">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[640px] text-left text-xs">
                                        <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase text-[10px] font-semibold">
                                            <tr>
                                                <th className="px-3.5 py-2">Product</th>
                                                <th className="px-3 py-2">Category</th>
                                                <th className="px-3 py-2">Price</th>
                                                <th className="px-3 py-2">Status</th>
                                                <th className="px-3 py-2 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {filteredProducts.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="py-12 px-4">
                                                        {searchQuery ? (
                                                            <p className="text-center text-muted-foreground text-xs">
                                                                No products found matching your search.
                                                            </p>
                                                        ) : (
                                                            <div className="flex flex-col items-center text-center max-w-2xl mx-auto space-y-4">
                                                                <div className="size-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                                                    <Store className="size-6" />
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <h3 className="text-base font-bold text-foreground">Your catalog is empty</h3>
                                                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                                                        Add your packages — so customers can order with one tap inside WhatsApp.
                                                                    </p>
                                                                </div>
                                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full pt-2 text-left">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setIsAddModalOpen(true)}
                                                                        className="rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/60 p-3.5 transition-colors cursor-pointer"
                                                                    >
                                                                        <p className="text-xs font-bold text-foreground">Add one product</p>
                                                                        <p className="text-[11px] text-muted-foreground mt-0.5">Name, price, photo — 1 minute.</p>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setIsImportModalOpen(true)}
                                                                        className="rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/60 p-3.5 transition-colors cursor-pointer text-left"
                                                                    >
                                                                        <p className="text-xs font-bold text-foreground">Import a CSV</p>
                                                                        <p className="text-[11px] text-muted-foreground mt-0.5">Upload many products at once.</p>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleSyncCatalog}
                                                                        className="rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/60 p-3.5 transition-colors cursor-pointer"
                                                                    >
                                                                        <p className="text-xs font-bold text-foreground">Sync from Meta</p>
                                                                        <p className="text-[11px] text-muted-foreground mt-0.5">Pull an existing Facebook catalog.</p>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredProducts.map((p) => (
                                                    <tr key={p.id} className="hover:bg-muted/20 transition-colors group">
                                                        <td className="px-3.5 py-2">
                                                            <div className="flex items-center gap-2.5">
                                                                <img
                                                                    src={p.image_url}
                                                                    alt={p.name}
                                                                    className="size-9 rounded-lg object-cover border border-border/80 shrink-0 bg-muted"
                                                                />
                                                                <div className="min-w-0">
                                                                    <div className="font-semibold text-foreground text-xs truncate max-w-[180px] sm:max-w-xs md:max-w-md flex items-center gap-1.5 flex-wrap">
                                                                        <span>{p.name}</span>
                                                                        {p.channel ? (
                                                                            <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.2 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
                                                                                📱 {p.channel.name}
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.2 rounded-full bg-muted text-muted-foreground border border-border/60 shrink-0">
                                                                                🌐 All Numbers
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <span className="text-[10px] font-mono text-muted-foreground">
                                                                        SKU: {p.retailer_id}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-2 text-muted-foreground text-xs">
                                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-normal">
                                                                {p.category}
                                                            </Badge>
                                                        </td>
                                                        <td className="px-3 py-2 font-bold text-foreground text-xs">
                                                            ₹{Number(p.price).toLocaleString('en-IN')}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {p.is_available ? (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                                                    In Stock
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-red-600 dark:text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">
                                                                    <span className="size-1.5 rounded-full bg-red-500" />
                                                                    Out of Stock
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-2 text-right">
                                                            <div className="flex items-center justify-end gap-1">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        setSelectedProductForSend(p);
                                                                        setIsSendProductModalOpen(true);
                                                                    }}
                                                                    className="h-7 w-7 p-0 text-muted-foreground hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                                                    title="Send this product to WhatsApp Phone"
                                                                >
                                                                    <Send className="size-3" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        setSelectedProductForPreview(p);
                                                                        setIsPreviewModalOpen(true);
                                                                    }}
                                                                    className="h-7 w-7 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                                                    title="Preview in WhatsApp"
                                                                >
                                                                    <Eye className="size-3" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => setDeletingProduct(p)}
                                                                    className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                                                    title="Delete product"
                                                                >
                                                                    <Trash2 className="size-3" />
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        ) : (
                            /* View 2: Compact Card Grid View */
                            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3">
                                {filteredProducts.map((p) => (
                                    <Card
                                        key={p.id}
                                        className="border-border/80 bg-card overflow-hidden shadow-2xs hover:border-primary/50 transition-all flex flex-col group"
                                    >
                                        {/* Product Image: 100% Full Visibility without cropping */}
                                        <div className="relative h-32 w-full bg-muted/30 overflow-hidden flex items-center justify-center p-2 border-b border-border/40">
                                            <img
                                                src={p.image_url}
                                                alt={p.name}
                                                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                                            />
                                            <Badge className="absolute top-1.5 left-1.5 bg-black/75 backdrop-blur-xs text-white text-[9px] font-semibold border-0 px-1.5 py-0">
                                                {p.category}
                                            </Badge>
                                            {p.is_available ? (
                                                <Badge className="absolute top-1.5 right-1.5 bg-primary text-primary-foreground text-[9px] font-semibold border-0 px-1.5 py-0">
                                                    IN STOCK
                                                </Badge>
                                            ) : (
                                                <Badge className="absolute top-1.5 right-1.5 bg-red-600 text-white text-[9px] font-semibold border-0 px-1.5 py-0">
                                                    OUT
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="p-2 flex-1 flex flex-col justify-between gap-1">
                                            <div className="space-y-0.5">
                                                <span className="text-[9px] font-mono text-muted-foreground uppercase block leading-none">
                                                    SKU: {p.retailer_id}
                                                </span>
                                                <div className="flex items-center gap-1 flex-wrap">
                                                    <h3 className="text-xs font-bold text-foreground line-clamp-1 leading-tight" title={p.name}>
                                                        {p.name}
                                                    </h3>
                                                    {p.channel ? (
                                                        <span className="text-[8px] font-semibold px-1 py-0 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                                            📱 {p.channel.name}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[8px] font-medium px-1 py-0 rounded bg-muted text-muted-foreground border border-border/50">
                                                            🌐 All
                                                        </span>
                                                    )}
                                                </div>
                                                {p.description ? (
                                                    <p className="text-[10px] text-muted-foreground line-clamp-1 leading-snug">
                                                        {p.description}
                                                    </p>
                                                ) : null}
                                            </div>

                                            <div className="pt-1.5 border-t border-border/60 flex items-center justify-between mt-auto">
                                                <div className="text-xs font-bold text-foreground">
                                                    ₹{Number(p.price).toLocaleString('en-IN')}
                                                </div>

                                                <div className="flex items-center gap-0.5">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setSelectedProductForSend(p);
                                                            setIsSendProductModalOpen(true);
                                                        }}
                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                                        title="Send to WhatsApp"
                                                    >
                                                        <Send className="size-3" />
                                                    </Button>

                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setSelectedProductForPreview(p);
                                                            setIsPreviewModalOpen(true);
                                                        }}
                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                                        title="Preview in WhatsApp"
                                                    >
                                                        <Eye className="size-3" />
                                                    </Button>

                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => setDeletingProduct(p)}
                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                                        title="Delete product"
                                                    >
                                                        <Trash2 className="size-3" />
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        )}

                        {productsPaginator && productsPaginator.last_page > 1 && (
                            <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs text-muted-foreground">
                                <span>
                                    Showing {productsPaginator.from ?? 0}–{productsPaginator.to ?? 0} of {productsPaginator.total} products
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!productsPaginator.prev_page_url}
                                        onClick={() => productsPaginator.prev_page_url && router.get(productsPaginator.prev_page_url, {}, { preserveState: true, preserveScroll: true })}
                                        className="h-7 text-xs"
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!productsPaginator.next_page_url}
                                        onClick={() => productsPaginator.next_page_url && router.get(productsPaginator.next_page_url, {}, { preserveState: true, preserveScroll: true })}
                                        className="h-7 text-xs"
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </TabsContent>

                    {/* ================= TAB 2: ORDERS ================= */}
                    <TabsContent value="orders" className="space-y-3">
                        <Card className="border-border/80 bg-card overflow-hidden shadow-2xs">
                            <CardHeader className="py-2.5 px-3.5 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                                        <ShoppingBag className="size-3.5 text-primary" />
                                        WhatsApp Cart Orders
                                    </CardTitle>
                                    <CardDescription className="text-[11px]">
                                        Orders received from customer chat cart submissions.
                                    </CardDescription>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleSimulateOrder}
                                    disabled={isSimulatingOrder}
                                    className="h-7 gap-1.5 text-xs border-dashed text-primary border-primary/40 hover:bg-primary/10"
                                >
                                    <Sparkles className="size-3" />
                                    {isSimulatingOrder ? 'Receiving...' : 'Test WhatsApp Order'}
                                </Button>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[640px] text-left text-xs">
                                        <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase text-[10px] font-semibold">
                                            <tr>
                                                <th className="px-3 py-2">Order ID</th>
                                                <th className="px-3 py-2">Customer</th>
                                                <th className="px-3 py-2">Items Ordered</th>
                                                <th className="px-3 py-2">Total Amount</th>
                                                <th className="px-3 py-2">Order Status</th>
                                                <th className="px-3 py-2 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {orders.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="text-center py-10 px-4">
                                                        <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-center space-y-1.5">
                                                            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-1">
                                                                <ShoppingBag className="size-5" />
                                                            </div>
                                                            <h4 className="text-xs font-bold text-foreground">No WhatsApp Cart Orders Yet</h4>
                                                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                                                                When a customer browses your catalog on WhatsApp and taps <strong>&quot;Send cart to business&quot;</strong>, their order will appear here in real-time.
                                                            </p>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ) : (
                                                orders.map((o) => (
                                                    <tr key={o.id} className="hover:bg-muted/20 transition-colors">
                                                    <td className="px-3 py-2 font-mono font-semibold text-foreground text-xs">
                                                        {o.order_number}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="font-semibold text-foreground text-xs">{o.customer_name || 'Customer'}</div>
                                                        <span className="font-mono text-muted-foreground text-[10px]">{o.customer_phone}</span>
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="space-y-0.5">
                                                            {o.items?.map((it, idx) => (
                                                                <div key={idx} className="text-[11px] text-foreground/90">
                                                                    {it.qty}x {it.name} <span className="text-muted-foreground">(@₹{it.price})</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 font-bold text-foreground text-xs">
                                                        ₹{Number(o.total_amount).toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <select
                                                            value={o.status}
                                                            onChange={(e) => handleUpdateStatus(o.id, e.target.value)}
                                                            className={`text-[10px] font-semibold rounded px-1.5 py-0.5 border focus:outline-none ${
                                                                o.status === 'paid'
                                                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                                                    : o.status === 'shipped'
                                                                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
                                                                    : o.status === 'delivered'
                                                                    ? 'bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-300'
                                                                    : o.status === 'cancelled'
                                                                    ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                                                                    : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                                                            }`}
                                                        >
                                                            <option value="pending">Pending Payment</option>
                                                            <option value="paid">Paid &amp; Confirmed</option>
                                                            <option value="shipped">Shipped</option>
                                                            <option value="delivered">Delivered</option>
                                                            <option value="cancelled">Cancelled</option>
                                                        </select>
                                                    </td>
                                                    <td className="px-3 py-2 text-right">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            asChild
                                                            className="h-7 text-xs text-primary hover:text-primary/80 gap-1 px-2"
                                                        >
                                                            <Link href={`/inbox?phone=${encodeURIComponent(o.customer_phone)}`}>
                                                                <MessageSquare className="size-3" />
                                                                Chat
                                                            </Link>
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                        </tbody>
                                    </table>
                                </div>
                            </CardContent>
                        </Card>

                        {ordersPaginator && ordersPaginator.last_page > 1 && (
                            <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs text-muted-foreground">
                                <span>
                                    Showing {ordersPaginator.from ?? 0}–{ordersPaginator.to ?? 0} of {ordersPaginator.total} orders
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!ordersPaginator.prev_page_url}
                                        onClick={() => ordersPaginator.prev_page_url && router.get(ordersPaginator.prev_page_url, {}, { preserveState: true, preserveScroll: true })}
                                        className="h-7 text-xs"
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!ordersPaginator.next_page_url}
                                        onClick={() => ordersPaginator.next_page_url && router.get(ordersPaginator.next_page_url, {}, { preserveState: true, preserveScroll: true })}
                                        className="h-7 text-xs"
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </TabsContent>

                    {/* ================= TAB 3: CHAT STORE PREVIEW ================= */}
                    <TabsContent value="preview" className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                            {/* Left: Explanation */}
                            <div className="md:col-span-6 space-y-4">
                                <Card className="border-border/80 bg-card p-5 rounded-xl shadow-xs">
                                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                                        <Store className="size-4 text-primary" />
                                        Native WhatsApp In-Chat Storefront
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                        Meta Cloud API allows businesses to send <strong>Single Product Messages</strong> or <strong>Multi-Product Catalog Messages</strong> directly to any customer. 
                                        When customers click &quot;View items&quot;, a full native catalog opens inside WhatsApp without loading an external browser.
                                    </p>

                                    <div className="mt-4 pt-3 border-t border-border/70 space-y-2">
                                        <h4 className="text-xs font-bold text-foreground">How WhatsApp Commerce Works:</h4>
                                        <ol className="text-xs text-muted-foreground space-y-1 list-decimal pl-4">
                                            <li>You send a Catalog or Product message to the customer.</li>
                                            <li>Customer views images, description, and price in ₹ (INR).</li>
                                            <li>Customer taps <strong>&quot;Add to Cart&quot;</strong> and chooses quantity.</li>
                                            <li>Customer taps <strong>&quot;Send Cart to Business&quot;</strong>.</li>
                                            <li>Order appears immediately in your Orders tab and Shared Inbox!</li>
                                        </ol>
                                    </div>
                                </Card>
                            </div>

                            {/* Right: Realistic WhatsApp Mobile Phone Simulation */}
                            <div className="md:col-span-6 flex justify-center min-w-0">
                                <div className="w-full max-w-[290px] sm:max-w-[320px] rounded-[32px] sm:rounded-[36px] border-4 border-neutral-800 bg-neutral-900 p-2.5 sm:p-3 shadow-2xl shadow-black/40">
                                    {/* Phone Screen Header */}
                                    <div className="rounded-[28px] overflow-hidden bg-[#0b141a] text-white text-xs">
                                        <div className="bg-[#202c33] p-3 flex items-center gap-2.5 border-b border-neutral-700">
                                            <div className="size-8 rounded-full bg-[#25D366] text-white flex items-center justify-center font-bold">
                                                D
                                            </div>
                                            <div className="flex-1">
                                                <div className="font-semibold text-white">DukanHisab Store</div>
                                                <div className="text-[10px] text-emerald-400">Official Business Account</div>
                                            </div>
                                        </div>

                                        {/* WhatsApp Chat Area */}
                                        <div className="p-3 bg-[#0b141a] min-h-[380px] space-y-3 flex flex-col justify-end">
                                            {/* Incoming Product Card Message */}
                                            <div className="bg-[#1f2c34] rounded-2xl overflow-hidden max-w-[260px] border border-neutral-700 shadow-md">
                                                {selectedProductForPreview && (
                                                    <>
                                                        <img
                                                            src={selectedProductForPreview.image_url}
                                                            alt={selectedProductForPreview.name}
                                                            className="w-full h-32 object-contain p-1 bg-black/20"
                                                        />
                                                        <div className="p-3 space-y-1">
                                                            <div className="text-[10px] text-emerald-400 font-mono">
                                                                SKU: {selectedProductForPreview.retailer_id}
                                                            </div>
                                                            <div className="text-xs font-bold text-white">
                                                                {selectedProductForPreview.name}
                                                            </div>
                                                            <div className="text-sm font-bold text-emerald-400">
                                                                ₹{Number(selectedProductForPreview.price).toLocaleString('en-IN')}
                                                            </div>
                                                            <p className="text-[10px] text-neutral-300 line-clamp-2">
                                                                {selectedProductForPreview.description}
                                                            </p>
                                                        </div>
                                                        <div className="border-t border-neutral-700 bg-[#111b21] p-2 text-center text-emerald-400 font-bold text-[11px] cursor-pointer hover:bg-[#182229]">
                                                            View in Catalog / Add to Cart
                                                        </div>
                                                    </>
                                                )}
                                            </div>

                                            {/* Customer Cart Simulation Message */}
                                            <div className="bg-[#005c4b] self-end rounded-2xl p-2.5 max-w-[220px] text-white text-[11px] space-y-1">
                                                <div className="font-bold flex items-center justify-between text-[10px] text-emerald-200">
                                                    <span>🛒 CART (1 Item)</span>
                                                    <span>₹{Number(selectedProductForPreview?.price || 799).toLocaleString('en-IN')}</span>
                                                </div>
                                                <p className="text-[10px]">
                                                    1x {selectedProductForPreview?.name || 'Classic Polo T-Shirt'}
                                                </p>
                                                <div className="text-[9px] text-emerald-200 text-right">Just now ✓✓</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </TabsContent>

                    {/* ================= TAB 4: SETTINGS ================= */}
                    <TabsContent value="settings" className="space-y-4">
                        <Card className="border-border/80 bg-card p-4 sm:p-6 rounded-xl shadow-xs max-w-2xl space-y-4">
                            <CardTitle className="text-sm sm:text-base font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <span className="flex items-center gap-2">
                                    <Sliders className="size-4 text-primary shrink-0" />
                                    <span>Meta Commerce Manager &amp; WhatsApp Catalog</span>
                                </span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0 self-start sm:self-auto">
                                    Official WhatsApp Catalog
                                </span>
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Configure your Meta Catalog ID to send the official <strong>&quot;🛍️ View Catalog&quot;</strong> in-chat storefront with interactive shopping cart.
                            </CardDescription>

                            <div className="space-y-3 pt-2">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-xs font-semibold">Meta Catalog ID</Label>
                                        <a
                                            href="https://business.facebook.com/commerce_manager"
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-[11px] text-primary hover:underline flex items-center gap-1 font-medium"
                                        >
                                            Find in Meta Commerce Manager &rarr;
                                        </a>
                                    </div>
                                    <div className="flex gap-2">
                                        <Input
                                            value={catalogIdInput}
                                            onChange={(e) => setCatalogIdInput(e.target.value)}
                                            placeholder="e.g. 934553439246885 (15-digit Meta Catalog ID)"
                                            className="h-9 text-xs font-mono bg-background"
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isSavingSettings}
                                            onClick={handleSaveCatalogSettings}
                                            className="h-9 shrink-0 gap-1 text-xs"
                                        >
                                            {isSavingSettings ? 'Saving...' : 'Save ID'}
                                        </Button>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        Enter your Catalog ID from <em>Facebook Business Manager &gt; Commerce Manager &gt; Catalogs</em>.
                                    </p>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Catalog Currency</Label>
                                    <Input defaultValue="INR (₹ Indian Rupee)" readOnly className="h-9 text-xs bg-muted/40" />
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Default Channel for Catalog</Label>
                                    <select
                                        value={selectedSenderChannel}
                                        onChange={(e) => setSelectedSenderChannel(e.target.value)}
                                        className="h-9 px-3 rounded-lg border border-input bg-background text-xs font-medium w-full"
                                    >
                                        {channels.map((ch) => (
                                            <option key={ch.id} value={ch.id}>
                                                {ch.name} ({ch.phone_number || 'No Number'})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Automated Hands-Free Scheduled Data Feed URL */}
                                <div className="space-y-1.5 p-3 rounded-xl border border-primary/20 bg-primary/5">
                                    <div className="flex items-center justify-between gap-2 min-w-0 flex-wrap">
                                        <Label className="text-xs font-semibold text-primary flex items-center gap-1.5 shrink-0">
                                            <Sparkles className="size-3.5 shrink-0" />
                                            <span>Scheduled Feed URL</span>
                                        </Label>
                                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-mono font-medium shrink-0">Auto-Sync</span>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        Paste this URL once in <em>Meta Commerce Manager &gt; Data sources &gt; Add items &gt; Data feed &gt; Scheduled feed</em>. Meta will automatically fetch all products you add to this panel!
                                    </p>
                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 min-w-0">
                                        <Input
                                            readOnly
                                            value={typeof window !== 'undefined' ? `${window.location.origin}/commerce/catalog-feed.csv${selectedSenderChannel ? `?channel_id=${selectedSenderChannel}` : ''}` : '/commerce/catalog-feed.csv'}
                                            className="h-8 text-[11px] font-mono bg-background min-w-0 flex-1 truncate"
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                if (typeof window !== 'undefined') {
                                                    const url = `${window.location.origin}/commerce/catalog-feed.csv${selectedSenderChannel ? `?channel_id=${selectedSenderChannel}` : ''}`;
                                                    navigator.clipboard.writeText(url);
                                                    alert('Copied Feed URL to clipboard!');
                                                }
                                            }}
                                            className="h-8 px-3 text-xs shrink-0 gap-1 cursor-pointer justify-center"
                                        >
                                            <Copy className="size-3" />
                                            <span>Copy Feed URL</span>
                                        </Button>
                                    </div>
                                </div>

                                {/* Quick Action Buttons for Meta Integration */}
                                <div className="pt-3 border-t border-border/70 flex flex-col sm:flex-row gap-2.5">
                                    <Button
                                        type="button"
                                        disabled={isLinkingCatalog}
                                        onClick={handleLinkCatalogToMeta}
                                        className="h-auto py-2.5 px-3 text-xs font-semibold flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-xs rounded-lg transition-all cursor-pointer"
                                    >
                                        <Store className="size-4 shrink-0" />
                                        <span>{isLinkingCatalog ? 'Connecting...' : 'Enable WhatsApp Storefront'}</span>
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={isSyncing}
                                        onClick={handleSyncCatalog}
                                        className="h-auto py-2.5 px-3 text-xs font-semibold flex-1 flex items-center justify-center gap-2 border-border/80 bg-background hover:bg-muted text-foreground shadow-2xs rounded-lg transition-all cursor-pointer"
                                    >
                                        <RefreshCw className={`size-4 shrink-0 ${isSyncing ? 'animate-spin text-primary' : ''}`} />
                                        <span>{isSyncing ? 'Syncing...' : 'Push Products to Meta'}</span>
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </TabsContent>
                </Tabs>

                {/* 4. Add Product Modal - Mobile & Desktop Responsive */}
                <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
                    <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-xl p-4 gap-2.5 overflow-y-auto max-h-[90vh]">
                        <DialogHeader className="pb-2 border-b border-border/60">
                            <DialogTitle className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                                <Plus className="size-4 text-primary" />
                                Add Product to WhatsApp Catalog
                            </DialogTitle>
                            <DialogDescription className="text-[11px] text-muted-foreground">
                                Item will sync with Meta Commerce Catalog for customer chat browsing.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleCreateProduct} className="space-y-2.5 pt-0.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                                {/* Left Column: Details */}
                                <div className="space-y-2">
                                    {channels.length > 0 && (
                                        <div className="space-y-0.5">
                                            <Label className="text-[11px] font-semibold text-foreground">Catalog Store / Number</Label>
                                            <select
                                                value={form.channel_id}
                                                onChange={(e) => setForm({ ...form, channel_id: e.target.value })}
                                                className="w-full h-7.5 rounded-lg border border-input bg-background px-2 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                                            >
                                                <option value="">🌐 All Numbers (Shared Across Workspace)</option>
                                                {channels.map((ch) => (
                                                    <option key={ch.id} value={ch.id}>
                                                        📱 {ch.name} ({ch.phone_number || 'No Number'})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    <div className="space-y-0.5">
                                        <Label className="text-[11px] font-semibold text-foreground">Product Name *</Label>
                                        <Input
                                            required
                                            placeholder="e.g. Cotton Polo T-Shirt"
                                            value={form.name}
                                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                                            className="h-7.5 text-xs"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-0.5">
                                            <Label className="text-[11px] font-semibold text-foreground">Price (₹ INR) *</Label>
                                            <Input
                                                type="number"
                                                required
                                                min="0"
                                                step="0.01"
                                                placeholder="799"
                                                value={form.price}
                                                onChange={(e) => setForm({ ...form, price: e.target.value })}
                                                className="h-7.5 text-xs font-semibold"
                                            />
                                        </div>
                                        <div className="space-y-0.5">
                                            <Label className="text-[11px] font-semibold text-foreground">Category</Label>
                                            <Input
                                                placeholder="Apparel, etc."
                                                value={form.category}
                                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                                className="h-7.5 text-xs"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-0.5">
                                        <Label className="text-[11px] font-semibold text-foreground">SKU / Retailer ID (Optional)</Label>
                                        <Input
                                            placeholder="TSHIRT-BLK-01"
                                            value={form.retailer_id}
                                            onChange={(e) => setForm({ ...form, retailer_id: e.target.value })}
                                            className="h-7.5 text-xs font-mono"
                                        />
                                    </div>

                                    <div className="space-y-0.5">
                                        <Label className="text-[11px] font-semibold text-foreground">Description</Label>
                                        <textarea
                                            rows={2}
                                            placeholder="Short description for customers..."
                                            value={form.description}
                                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                                            className="w-full h-12 rounded-lg border border-input bg-background px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                                        />
                                    </div>
                                </div>

                                {/* Right Column: Image Selection */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                                            <ImageIcon className="size-3.5 text-primary" />
                                            Product Image
                                        </Label>
                                        <div className="flex items-center gap-0.5 bg-muted p-0.5 rounded-md text-[10px]">
                                            <button
                                                type="button"
                                                onClick={() => setImageMode('upload')}
                                                className={`px-1.5 py-0.5 rounded font-medium transition-colors ${
                                                    imageMode === 'upload'
                                                        ? 'bg-card text-foreground shadow-xs'
                                                        : 'text-muted-foreground hover:text-foreground'
                                                }`}
                                            >
                                                📁 File
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setImageMode('url')}
                                                className={`px-1.5 py-0.5 rounded font-medium transition-colors ${
                                                    imageMode === 'url'
                                                        ? 'bg-card text-foreground shadow-xs'
                                                        : 'text-muted-foreground hover:text-foreground'
                                                }`}
                                            >
                                                🔗 URL
                                            </button>
                                        </div>
                                    </div>

                                    {imageMode === 'upload' ? (
                                        <div>
                                            {imagePreview ? (
                                                <div className="rounded-xl border border-border p-2 bg-muted/20 flex flex-col items-center justify-center gap-1.5 h-36">
                                                    <img
                                                        src={imagePreview}
                                                        alt="Preview"
                                                        className="size-16 rounded-md object-cover border border-border shadow-xs"
                                                    />
                                                    <div className="text-center w-full truncate">
                                                        <p className="text-[11px] font-semibold text-foreground truncate px-1">
                                                            {imageFile?.name || 'Selected Image'}
                                                        </p>
                                                        <p className="text-[9px] text-muted-foreground">
                                                            {imageFile ? `${(imageFile.size / 1024).toFixed(1)} KB` : 'Ready to upload'}
                                                        </p>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={handleRemoveImage}
                                                        className="h-5 px-1.5 text-[10px] text-red-600 hover:bg-red-50 hover:text-red-700"
                                                    >
                                                        <X className="size-2.5 mr-1" />
                                                        Change
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div>
                                                    <input
                                                        type="file"
                                                        id="product-file-upload"
                                                        accept="image/*"
                                                        onChange={handleImageFileChange}
                                                        className="hidden"
                                                    />
                                                    <label
                                                        htmlFor="product-file-upload"
                                                        className="flex flex-col items-center justify-center border-2 border-dashed border-border/80 hover:border-primary rounded-xl p-2 text-center cursor-pointer bg-muted/15 hover:bg-muted/30 transition-all group h-36"
                                                    >
                                                        <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary group-hover:scale-110 transition-transform mb-1">
                                                            <Upload className="size-3.5" />
                                                        </div>
                                                        <p className="text-[11px] font-semibold text-foreground">
                                                            Click to browse image
                                                        </p>
                                                        <p className="text-[9px] text-muted-foreground mt-0.5">
                                                            JPG, PNG, WEBP up to 10MB
                                                        </p>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5">
                                            <Input
                                                type="url"
                                                placeholder="https://example.com/image.jpg"
                                                value={form.image_url}
                                                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                                                className="h-7.5 text-xs"
                                            />
                                            {form.image_url ? (
                                                <div className="size-24 mx-auto rounded-lg overflow-hidden border border-border">
                                                    <img src={form.image_url} alt="Preview" className="w-full h-full object-cover" />
                                                </div>
                                            ) : (
                                                <div className="h-24 rounded-lg border border-dashed border-border flex items-center justify-center text-[10px] text-muted-foreground">
                                                    Enter image URL above
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Actions Footer */}
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="h-7.5 px-3 text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    className="bg-primary text-primary-foreground hover:bg-primary/90 h-7.5 text-xs font-semibold px-4 shadow-sm shadow-primary/20"
                                >
                                    Save &amp; Sync to Catalog
                                </Button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* 5. WhatsApp Product Preview Modal - Compact & Native */}
                <Dialog open={isPreviewModalOpen} onOpenChange={setIsPreviewModalOpen}>
                    <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-[320px] p-0 overflow-hidden border-border/80 shadow-2xl rounded-2xl gap-0">
                        {/* WhatsApp Brand Header */}
                        <div className="bg-[#075E54] text-white px-3.5 py-2.5 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="size-7 rounded-full bg-[#25D366] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                                    <ShoppingBag className="size-3.5" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold leading-tight text-white">WhatsApp Preview</h4>
                                    <span className="text-[10px] text-emerald-200">Catalog Product Card</span>
                                </div>
                            </div>
                        </div>

                        {selectedProductForPreview && (
                            <div className="p-3 bg-[#e5ddd5] dark:bg-[#0b141a] flex flex-col items-center">
                                {/* Single WhatsApp Message Card */}
                                <div className="w-full max-w-[270px] bg-white dark:bg-[#1f2c34] rounded-xl overflow-hidden shadow-md border border-black/5 dark:border-neutral-700">
                                    {/* Product Image */}
                                    <div className="relative h-32 w-full bg-neutral-100 dark:bg-neutral-900 overflow-hidden">
                                        <img
                                            src={selectedProductForPreview.image_url}
                                            alt={selectedProductForPreview.name}
                                            className="w-full h-full object-contain p-1"
                                        />
                                        <Badge className="absolute top-1.5 left-1.5 bg-black/70 backdrop-blur-xs text-white text-[9px] px-1.5 py-0 h-4 border-0">
                                            {selectedProductForPreview.category}
                                        </Badge>
                                    </div>

                                    {/* Product Details */}
                                    <div className="p-2.5 space-y-1">
                                        <div className="text-[9px] font-mono text-muted-foreground uppercase">
                                            SKU: {selectedProductForPreview.retailer_id}
                                        </div>
                                        <h4 className="text-xs font-bold text-foreground line-clamp-1">
                                            {selectedProductForPreview.name}
                                        </h4>
                                        <div className="text-sm font-bold text-[#008069] dark:text-[#25D366]">
                                            ₹{Number(selectedProductForPreview.price).toLocaleString('en-IN')}
                                        </div>
                                        <p className="text-[10px] text-muted-foreground line-clamp-2 leading-snug">
                                            {selectedProductForPreview.description}
                                        </p>
                                    </div>

                                    {/* In-Chat Action Button */}
                                    <div className="border-t border-border/60 bg-muted/30 p-2 text-center text-xs font-bold text-[#008069] dark:text-[#25D366] flex items-center justify-center gap-1.5">
                                        <ShoppingBag className="size-3" />
                                        View in Catalog
                                    </div>

                                    {/* Message Timestamp */}
                                    <div className="text-[9px] text-muted-foreground text-right pr-2 pb-1">
                                        Just now ✓✓
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Minimal Footer */}
                        <div className="bg-card px-3 py-2 flex items-center justify-between border-t border-border/60 text-xs">
                            <span className="text-[10px] text-muted-foreground font-mono truncate max-w-[170px]">
                                ID: {catalogMeta.catalog_id}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsPreviewModalOpen(false)}
                                className="h-6.5 px-2.5 text-[11px]"
                            >
                                Close
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* 6. Delete Product Confirmation Dialog Modal */}
                <Dialog
                    open={!!deletingProduct}
                    onOpenChange={(open) => {
                        if (!open && !isDeleting) setDeletingProduct(null);
                    }}
                >
                    <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-[360px] p-5">
                        <DialogHeader className="items-center text-center">
                            <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/50 mb-2 text-red-600">
                                <Trash2 className="size-5" />
                            </div>
                            <DialogTitle className="text-sm font-bold text-foreground">
                                Delete Catalog Product?
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground pt-1 text-center">
                                Are you sure you want to remove <span className="font-semibold text-foreground">&quot;{deletingProduct?.name}&quot;</span> from your WhatsApp Commerce Catalog?
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex items-center gap-2 pt-3">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isDeleting}
                                onClick={() => setDeletingProduct(null)}
                                className="flex-1 h-8 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                disabled={isDeleting}
                                onClick={handleConfirmDelete}
                                className="flex-1 h-8 text-xs bg-red-600 hover:bg-red-700 text-white font-semibold shadow-xs"
                            >
                                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* 7. Send Catalog to Customer Modal */}
                <Dialog open={isSendCatalogModalOpen} onOpenChange={setIsSendCatalogModalOpen}>
                    <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-md p-5 overflow-y-auto max-h-[90vh]">
                        <DialogHeader className="pb-2 border-b border-border/60">
                            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
                                <Send className="size-4 text-primary" />
                                Send Full Catalog to WhatsApp Customer
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Sends an official WhatsApp Interactive Catalog message. Customer can tap &quot;View catalog&quot; and send items to cart.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleSendCatalog} className="space-y-3.5 pt-1">
                            {channels.length > 0 && (
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-foreground">Send From WhatsApp Number *</Label>
                                    <select
                                        value={selectedSenderChannel}
                                        onChange={(e) => setSelectedSenderChannel(e.target.value)}
                                        className="w-full h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                                    >
                                        {channels.map((ch) => (
                                            <option key={ch.id} value={ch.id}>
                                                {ch.name} ({ch.phone_number || 'No Number'}) {ch.is_default ? '— Default (Primary)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="space-y-1">
                                <Label className="text-xs font-semibold text-foreground">Customer Phone Number (with Country Code) *</Label>
                                <Input
                                    required
                                    type="tel"
                                    placeholder="+91 98981 23456"
                                    value={catalogPhone}
                                    onChange={(e) => setCatalogPhone(e.target.value)}
                                    className="h-9 text-xs font-mono"
                                />
                                <span className="text-[10px] text-muted-foreground">Example: +919898123456</span>
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-semibold text-foreground">Message Note</Label>
                                <textarea
                                    rows={2}
                                    value={catalogNote}
                                    onChange={(e) => setCatalogNote(e.target.value)}
                                    className="w-full rounded-lg border border-input bg-background p-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                                />
                            </div>

                            <div className="rounded-xl border border-border/80 bg-muted/20 p-3 space-y-1.5 text-xs text-muted-foreground">
                                <div className="flex items-center gap-1.5 font-semibold text-foreground text-[11px]">
                                    <ShoppingBag className="size-3.5 text-primary" />
                                    Active Catalog: {catalogMeta.catalog_id}
                                </div>
                                <p className="text-[11px]">
                                    Customer will receive a message with an interactive &quot;View items&quot; button opening your store inside WhatsApp.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setIsSendCatalogModalOpen(false)}
                                    className="h-8 px-3 text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={isSendingCatalog}
                                    className="bg-primary text-primary-foreground hover:bg-primary/90 h-8 text-xs font-semibold px-4 shadow-sm shadow-primary/20"
                                >
                                    <Send className="size-3 mr-1.5" />
                                    {isSendingCatalog ? 'Sending...' : 'Send Catalog Now'}
                                </Button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* 8. Send Single Product to Customer Modal */}
                <Dialog open={isSendProductModalOpen} onOpenChange={setIsSendProductModalOpen}>
                    <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-md p-5 overflow-y-auto max-h-[90vh]">
                        <DialogHeader className="pb-2 border-b border-border/60">
                            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
                                <Send className="size-4 text-blue-600" />
                                Send Product to WhatsApp Customer
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Sends this single product card directly into the customer&apos;s WhatsApp chat.
                            </DialogDescription>
                        </DialogHeader>

                        {selectedProductForSend && (
                            <form onSubmit={handleSendProduct} className="space-y-3.5 pt-1">
                                {/* Selected Product preview bar */}
                                <div className="flex items-center gap-3 p-2.5 rounded-xl border border-border/80 bg-muted/20">
                                    <img
                                        src={selectedProductForSend.image_url}
                                        alt={selectedProductForSend.name}
                                        className="size-12 rounded-lg object-cover border border-border shadow-xs"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-xs font-bold text-foreground truncate">{selectedProductForSend.name}</h4>
                                        <div className="text-xs font-semibold text-primary">
                                            ₹{Number(selectedProductForSend.price).toLocaleString('en-IN')}
                                        </div>
                                        <span className="text-[10px] text-muted-foreground font-mono">SKU: {selectedProductForSend.retailer_id}</span>
                                    </div>
                                </div>

                                {channels.length > 0 && (
                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold text-foreground">Send From WhatsApp Number *</Label>
                                        <select
                                            value={selectedSenderChannel}
                                            onChange={(e) => setSelectedSenderChannel(e.target.value)}
                                            className="w-full h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                                        >
                                            {channels.map((ch) => (
                                                <option key={ch.id} value={ch.id}>
                                                    {ch.name} ({ch.phone_number || 'No Number'}) {ch.is_default ? '— Default (Primary)' : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-foreground">Customer Phone Number *</Label>
                                    <Input
                                        required
                                        type="tel"
                                        placeholder="+91 98981 23456"
                                        value={productPhone}
                                        onChange={(e) => setProductPhone(e.target.value)}
                                        className="h-9 text-xs font-mono"
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setIsSendProductModalOpen(false)}
                                        className="h-8 px-3 text-xs"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={isSendingProduct}
                                        className="bg-blue-600 text-white hover:bg-blue-700 h-8 text-xs font-semibold px-4 shadow-sm"
                                    >
                                        <Send className="size-3 mr-1.5" />
                                        {isSendingProduct ? 'Sending...' : 'Send Product to WhatsApp'}
                                    </Button>
                                </div>
                            </form>
                        )}
                    </DialogContent>
                </Dialog>
            </div>
            {/* Import CSV Modal */}
            <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-sm font-bold">Import Products from CSV</DialogTitle>
                        <DialogDescription className="text-xs">
                            Upload a CSV file with columns: <code className="font-mono">name, price, category, sku, description, image_url</code>
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!importFile) return;
                            setIsImporting(true);
                            router.post(
                                '/commerce/import-csv',
                                { file: importFile },
                                {
                                    forceFormData: true,
                                    onFinish: () => setIsImporting(false),
                                    onSuccess: () => {
                                        setIsImportModalOpen(false);
                                        setImportFile(null);
                                    },
                                }
                            );
                        }}
                        className="space-y-4 pt-2"
                    >
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            required
                            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
                        />
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setIsImportModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={!importFile || isImporting}
                                className="bg-emerald-700 hover:bg-emerald-800 text-white"
                            >
                                {isImporting ? 'Importing...' : 'Upload & Import'}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
