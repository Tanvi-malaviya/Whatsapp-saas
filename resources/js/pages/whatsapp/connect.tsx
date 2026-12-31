import { useMetaSignup } from '@/hooks/use-meta-signup';
import { api } from '@/lib/api';
import { useState, useEffect, useRef } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Smartphone,
    CheckCircle2,
    ShieldCheck,
    AlertCircle,
    Building2,
    ExternalLink,
    Zap,
    Plus,
    Copy,
    Check,
    Trash2,
    RefreshCw,
    QrCode,
    Radio,
    Sparkles,
    ChevronRight,
    Send,
    CreditCard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type Channel = {
    id: string;
    name: string;
    phone_number: string;
    phone_number_id: string;
    waba_id: string;
    quality_rating: string;
    messaging_limit: string;
    status: string;
    is_default: boolean;
    access_token?: string;
    app_id?: string;
    app_secret?: string;
    webhook_verified_at: string | null;
    created_at: string;
};

type Props = {
    channels?: Channel[];
    defaultWebhookUrl?: string;
    defaultVerifyToken?: string;
    metaAppId?: string;
    graphVersion?: string;
    maxChannels?: number;
    channelsCount?: number;
    canAddMore?: boolean;
    isSubscriptionActive?: boolean;
};

export default function WhatsAppConnect({
    channels = [],
    defaultWebhookUrl = '',
    defaultVerifyToken = '',
    metaAppId = '',
    graphVersion = 'v22.0',
    maxChannels = 1,
    channelsCount = 0,
    canAddMore = true,
    isSubscriptionActive = true,
}: Props) {
    const { tenant } = usePage().props as any;
    const currentOrg = tenant?.current;

    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [syncingChannelId, setSyncingChannelId] = useState<string | null>(null);
    const [syncNotice, setSyncNotice] = useState<string | null>(null);
    const [isPaywallOpen, setIsPaywallOpen] = useState(false);

    const { launch: launchDirectMetaWizard, busy: isConnecting } = useMetaSignup({ appId: metaAppId, graphVersion, onError: setSyncNotice });

    const handleConnectClick = () => {
        if (!isSubscriptionActive) {
            setIsPaywallOpen(true);
            return;
        }
        launchDirectMetaWizard();
    };

    // Synchronize an active channel directly from Meta
    const handleSyncActiveChannel = async (channelId: string) => {
        setSyncingChannelId(channelId);
        setSyncNotice(null);
        try {
            const res = await fetch('/channels/sync-meta', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
            });
            const data = await res.json();
            if (data.success) {
                setSyncNotice(data.message || 'Synced successfully from Meta!');
                router.reload({ only: ['channels', 'channelsCount', 'canAddMore', 'whatsapp'] });
            } else {
                setSyncNotice(data.message || 'Could not sync from Meta.');
            }
        } catch (e: any) {
            setSyncNotice('Sync error: ' + e.message);
        } finally {
            setSyncingChannelId(null);
            setTimeout(() => setSyncNotice(null), 5000);
        }
    };

    const copyToClipboard = (text: string, field: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const handleDelete = (id: string, name: string) => {
        if (confirm(`Are you sure you want to disconnect WhatsApp number "${name}"? Message history will be safely preserved.`)) {
            router.delete(`/channels/${id}`, {
                preserveScroll: true,
            });
        }
    };

    return (
        <>
            <Head title="WhatsApp Channels & Phone Number Management" />

            <div className="flex flex-1 flex-col gap-5 p-4 sm:p-6 w-full min-w-0 overflow-x-clip font-sans">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">WhatsApp numbers</h1>
                        <p className="text-xs text-muted-foreground">
                            Your business numbers connected through Meta.{' '}
                            {maxChannels > 0 ? `You are using ${channelsCount} of ${maxChannels} slots.` : 'Unlimited numbers plan active.'}
                        </p>
                    </div>

                    {/* Primary Action: Connect via Meta Only (No Manual Entry) */}
                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            type="button"
                            size="sm"
                            disabled={isConnecting || !canAddMore}
                            onClick={handleConnectClick}
                            className="h-9 px-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-semibold rounded-xl gap-2 shadow-md shadow-emerald-500/20 cursor-pointer"
                        >
                            <Plus className="size-4" />
                            <span>{isConnecting ? 'Opening Meta...' : 'Connect Number via Meta'}</span>
                        </Button>
                    </div>
                </div>

                {/* Quota limit warning alert if limit reached */}
                {!canAddMore && (
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-xs shadow-2xs">
                        <AlertCircle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>
                            <strong>Number Quota Reached:</strong> Your current subscription allows a maximum of <strong>{maxChannels}</strong> WhatsApp number{maxChannels > 1 ? 's' : ''}. Contact your administrator to increase your number allowance.
                        </span>
                    </div>
                )}

                {syncNotice && (
                    <div className="rounded-xl bg-primary/10 border border-primary/20 px-3.5 py-2 text-xs text-primary font-medium flex items-center justify-between">
                        <span>{syncNotice}</span>
                        <button onClick={() => setSyncNotice(null)} className="text-primary hover:text-primary/70 text-xs font-semibold cursor-pointer">
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Connected Channels List */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <span>Connected Numbers ({channels.length})</span>
                            {currentOrg && (
                                <Badge variant="outline" className="text-[10px] text-foreground font-normal border-border bg-muted/40 py-0">
                                    Workspace: <strong className="ml-1 text-primary font-bold">{currentOrg.name}</strong>
                                </Badge>
                            )}
                        </div>
                    </div>

                    {channels.length === 0 ? (
                        <Card className="border-border/80 bg-card p-8 text-center shadow-2xs rounded-2xl">
                            <div className="flex size-14 mx-auto items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 mb-3 shadow-sm">
                                <Smartphone className="size-7" />
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-foreground">
                                No WhatsApp Numbers Connected
                            </h3>
                            <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1.5 mb-4 leading-relaxed">
                                Link your official WhatsApp Business number directly through Facebook &amp; Meta. No need to look up Phone IDs, WABA IDs, or access tokens manually.
                            </p>
                            <Button
                                size="sm"
                                disabled={isConnecting || !canAddMore}
                                onClick={handleConnectClick}
                                className="h-9 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-semibold rounded-xl gap-2 shadow-md shadow-emerald-500/20 cursor-pointer"
                            >
                                <Plus className="size-4" />
                                <span>Connect with Meta Now</span>
                            </Button>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {channels.map((ch) => (
                                <Card
                                    key={ch.id}
                                    className="border-border/80 bg-card overflow-hidden shadow-2xs hover:border-emerald-500/40 transition-all rounded-2xl"
                                >
                                    <div className="p-4 sm:p-5 space-y-4">
                                        {/* Top Row: Icon + Name + Default + Connected */}
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                    <Smartphone className="size-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h3 className="text-sm font-bold text-foreground truncate">
                                                            {ch.name}
                                                        </h3>
                                                        {ch.is_default && (
                                                            <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                                                Default
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs font-semibold text-muted-foreground mt-0.5">
                                                        {ch.phone_number || 'Registered'}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                                Connected
                                            </span>
                                        </div>

                                        {/* 3 Mini-Tiles: Quality, Daily limit, Webhook */}
                                        <div className="grid grid-cols-3 gap-2.5">
                                            <div className="rounded-xl bg-muted/40 border border-border/50 p-2.5">
                                                <p className="text-[10px] font-medium text-muted-foreground">Quality</p>
                                                <p className={`text-xs font-bold mt-0.5 ${
                                                    ch.quality_rating === 'GREEN'
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-amber-600 dark:text-amber-400'
                                                }`}>
                                                    {ch.quality_rating || 'Pending'}
                                                </p>
                                            </div>
                                            <div className="rounded-xl bg-muted/40 border border-border/50 p-2.5">
                                                <p className="text-[10px] font-medium text-muted-foreground">Daily limit</p>
                                                <p className="text-xs font-bold text-foreground mt-0.5">
                                                    {ch.messaging_limit || '250 chats'}
                                                </p>
                                            </div>
                                            <div className="rounded-xl bg-muted/40 border border-border/50 p-2.5">
                                                <p className="text-[10px] font-medium text-muted-foreground">Webhook</p>
                                                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                                                    Listening
                                                </p>
                                            </div>
                                        </div>

                                        {/* Collapsible Technical IDs */}
                                        <details className="text-xs text-muted-foreground">
                                            <summary className="cursor-pointer font-medium hover:text-foreground select-none">
                                                Technical IDs
                                            </summary>
                                            <div className="mt-2 space-y-1 rounded-lg bg-muted/30 p-2.5 font-mono text-[11px]">
                                                <div>Phone ID: <span className="text-foreground font-semibold">{ch.phone_number_id}</span></div>
                                                <div>WABA ID: <span className="text-foreground font-semibold">{ch.waba_id}</span></div>
                                            </div>
                                        </details>

                                        {/* Actions Per Active Channel */}
                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                                className="h-8 text-xs px-3 rounded-lg border-border/80 text-foreground hover:bg-muted"
                                            >
                                                <Link href={`/channels/${ch.id}`}>
                                                    Test chat
                                                </Link>
                                            </Button>

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={syncingChannelId === ch.id}
                                                onClick={() => handleSyncActiveChannel(ch.id)}
                                                className="h-8 text-xs px-3 rounded-lg border-border/80 text-foreground hover:bg-muted cursor-pointer"
                                                title="Sync quality rating, limits, and verified name from Meta"
                                            >
                                                <span>{syncingChannelId === ch.id ? 'Syncing...' : 'Sync from Meta'}</span>
                                            </Button>

                                            {!ch.is_default && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        router.post(`/channels/${ch.id}/set-default`, {}, { preserveScroll: true });
                                                    }}
                                                    className="h-8 text-xs px-3 rounded-lg border-border/80 text-foreground hover:bg-muted"
                                                    title="Set as primary WhatsApp sender"
                                                >
                                                    Make default
                                                </Button>
                                            )}

                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleDelete(ch.id, ch.name)}
                                                className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 ml-auto"
                                                title="Disconnect channel"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>

                {/* Webhook setup */}
                <Card className="border-border/80 bg-card rounded-2xl shadow-2xs overflow-hidden mt-2">
                    <CardHeader className="py-3 px-4 border-b border-border/60 bg-muted/20">
                        <CardTitle className="text-sm font-bold text-foreground">Webhook setup</CardTitle>
                        <CardDescription className="text-xs">
                            Needed once so customer replies reach your inbox. Already done — showing for reference.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-600">1</span>
                                    <label className="text-xs font-semibold text-foreground">Callback URL</label>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <input
                                        readOnly
                                        value={defaultWebhookUrl}
                                        className="w-full rounded-lg border border-input bg-muted/40 px-2.5 py-1.5 text-[11px] text-foreground font-mono truncate"
                                    />
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => copyToClipboard(defaultWebhookUrl, 'webhookUrl')}
                                        className="h-8 shrink-0 text-xs px-2.5 rounded-lg border-border gap-1 hover:bg-muted cursor-pointer"
                                    >
                                        {copiedField === 'webhookUrl' ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                                    </Button>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-600">2</span>
                                    <label className="text-xs font-semibold text-foreground">Verify token</label>
                                </div>
                                <input
                                    readOnly
                                    value={defaultVerifyToken || 'Managed in platform settings'}
                                    className="w-full rounded-lg border border-input bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground font-mono"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-600">3</span>
                                    <label className="text-xs font-semibold text-foreground">Subscribe to these fields</label>
                                </div>
                                <div className="rounded-lg border border-input bg-muted/40 px-2.5 py-1.5 text-[11px] font-mono text-foreground truncate">
                                    messages · message_template_status_update · phone_number_quality_update
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Subscription Required Paywall Modal */}
                <Dialog open={isPaywallOpen} onOpenChange={setIsPaywallOpen}>
                    <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md p-6 text-center">
                        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 mb-3">
                            <CreditCard className="size-6" />
                        </div>
                        <DialogHeader>
                            <DialogTitle className="text-base font-bold text-center">Subscription Plan Required</DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground pt-1.5 text-center leading-relaxed">
                                Please purchase or activate an annual subscription plan before connecting your official WhatsApp business number.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="pt-4 flex flex-col sm:flex-row gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsPaywallOpen(false)}
                                className="flex-1 text-xs h-9 cursor-pointer"
                            >
                                Cancel
                            </Button>
                            <Button
                                asChild
                                size="sm"
                                className="flex-1 text-xs h-9 bg-[#47b672] hover:bg-[#3ca062] text-white font-semibold cursor-pointer"
                            >
                                <Link href="/subscription">
                                    Purchase Plan
                                </Link>
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}
