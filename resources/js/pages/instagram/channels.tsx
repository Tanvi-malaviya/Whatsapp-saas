import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    Instagram,
    Plus,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    Send,
    Trash2,
    Play,
    Pause,
    Copy,
    Check,
    ExternalLink,
    Shield,
    Sparkles,
    Radio,
    Clock,
    HelpCircle,
    Info,
    Settings,
    Key,
    Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Account = {
    id: string;
    ig_user_id: string;
    username: string;
    name: string | null;
    profile_picture_url: string | null;
    status: 'active' | 'reconnect_needed' | 'paused' | 'revoked';
    is_default: boolean;
    connected_tools_enabled: boolean;
    token_expires_at: string | null;
    days_until_token_expiry: number | null;
    is_expiring_soon: boolean;
    last_webhook_at: string;
    connected_at: string;
    last_error: string | null;
};

type Props = {
    accounts: Account[];
    isConfigured: boolean;
    appId: string;
    configId?: string;
    appSecretConfigured?: boolean;
    redirectUri?: string;
    webhookUrl: string;
    verifyToken: string;
};

export default function InstagramChannels({
    accounts = [],
    isConfigured = false,
    appId = '',
    configId = '',
    appSecretConfigured = false,
    redirectUri = '',
    webhookUrl,
    verifyToken,
}: Props) {
    const [connecting, setConnecting] = useState(false);
    const [blockedPopupUrl, setBlockedPopupUrl] = useState<string | null>(null);
    const [copiedWebhook, setCopiedWebhook] = useState(false);
    const [copiedToken, setCopiedToken] = useState(false);
    const [copiedRedirect, setCopiedRedirect] = useState(false);

    // Meta App Setup Settings modal state
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [settingsAppId, setSettingsAppId] = useState(appId || '');
    const [settingsConfigId, setSettingsConfigId] = useState(configId || '');
    const [settingsAppSecret, setSettingsAppSecret] = useState('');
    const [settingsVerifyToken, setSettingsVerifyToken] = useState(verifyToken || '');
    const [savingSettings, setSavingSettings] = useState(false);

    // Test message modal state
    const [testModalAccount, setTestModalAccount] = useState<Account | null>(null);
    const [testRecipient, setTestRecipient] = useState('');
    const [testMessageText, setTestMessageText] = useState('Hello from Sathwara Instagram Reply Bot! Test connection successful.');
    const [sendingTest, setSendingTest] = useState(false);

    // Delete modal state
    const [disconnectAccount, setDisconnectAccount] = useState<Account | null>(null);
    const [disconnecting, setDisconnecting] = useState(false);

    // Checklist modal state
    const [isChecklistOpen, setIsChecklistOpen] = useState(false);

    // Listen for OAuth callback message from popup window
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data?.type === 'INSTAGRAM_CONNECTED') {
                setConnecting(false);
                setIsChecklistOpen(false);
                router.reload();
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, []);

    const copyToClipboard = (text: string, type: 'webhook' | 'token' | 'redirect') => {
        navigator.clipboard.writeText(text);
        if (type === 'webhook') {
            setCopiedWebhook(true);
            setTimeout(() => setCopiedWebhook(false), 2000);
        } else if (type === 'token') {
            setCopiedToken(true);
            setTimeout(() => setCopiedToken(false), 2000);
        } else if (type === 'redirect') {
            setCopiedRedirect(true);
            setTimeout(() => setCopiedRedirect(false), 2000);
        }
    };

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        if (!settingsAppId.trim()) return;

        setSavingSettings(true);
        router.post(
            '/instagram/settings',
            {
                instagram_app_id: settingsAppId.trim(),
                instagram_config_id: settingsConfigId.trim(),
                instagram_app_secret: settingsAppSecret.trim(),
                instagram_verify_token: settingsVerifyToken.trim(),
            },
            {
                onSuccess: () => {
                    setSavingSettings(false);
                    setIsSettingsOpen(false);
                },
                onError: () => setSavingSettings(false),
            }
        );
    };

    const handleConnectClick = async () => {
        setConnecting(true);
        setBlockedPopupUrl(null);

        // Request browser notification permission if not yet decided
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
        }

        try {
            const response = await fetch('/instagram/oauth/connect', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
            });

            const data = await response.json();

            if (data.success && data.authorize_url) {
                // Open popup window as specified in Section 8.2
                const width = 600;
                const height = 750;
                const left = window.screen.width / 2 - width / 2;
                const top = window.screen.height / 2 - height / 2;

                const popup = window.open(
                    data.authorize_url,
                    'instagram_oauth_popup',
                    `width=${width},height=${height},top=${top},left=${left},scrollbars=yes,status=1`
                );

                if (!popup || popup.closed || typeof popup.closed === 'undefined') {
                    setBlockedPopupUrl(data.authorize_url);
                    setConnecting(false);
                } else {
                    // Poll for popup close (handles manual close or Cross-Origin-Opener-Policy severing window.opener)
                    const pollTimer = window.setInterval(() => {
                        if (popup.closed) {
                            window.clearInterval(pollTimer);
                            setConnecting(false);
                            router.reload();
                        }
                    }, 500);
                }
            } else {
                alert(data.error || 'Failed to start Instagram connection.');
                setConnecting(false);
            }
        } catch (err: any) {
            alert(err.message || 'Error initiating connection.');
            setConnecting(false);
        }
    };

    const handleSendTestMessage = (e: React.FormEvent) => {
        e.preventDefault();
        if (!testModalAccount || !testRecipient.trim()) return;

        setSendingTest(true);
        router.post(
            `/instagram/channels/${testModalAccount.id}/test`,
            {
                recipient_id: testRecipient.trim(),
                message: testMessageText.trim(),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSendingTest(false);
                    setTestModalAccount(null);
                    setTestRecipient('');
                },
                onError: () => {
                    setSendingTest(false);
                },
            }
        );
    };

    const handleToggleBot = (accountId: string) => {
        router.post(`/instagram/channels/${accountId}/toggle-bot`, {}, { preserveScroll: true });
    };

    const handleConfirmDisconnect = () => {
        if (!disconnectAccount) return;
        setDisconnecting(true);
        router.delete(`/instagram/channels/${disconnectAccount.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDisconnecting(false);
                setDisconnectAccount(null);
            },
            onError: () => {
                setDisconnecting(false);
            },
        });
    };

    return (
        <>
            <Head title="Instagram Channels & Connect" />

            <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6 max-w-7xl mx-auto w-full">
                {/* Header Banner */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                            <div className="size-9 rounded-xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] flex items-center justify-center text-white shadow-sm">
                                <Instagram className="size-5" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-xl font-bold tracking-tight text-foreground">
                                        Instagram Channels
                                    </h1>
                                    <Badge variant="outline" className="text-[10px] uppercase font-semibold text-pink-600 border-pink-500/30 bg-pink-500/5">
                                        Official Meta API
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Manage connected Instagram Business &amp; Creator accounts for Comment-to-DM, keyword bots, and shared inbox.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsSettingsOpen(true)}
                            className="gap-1.5 h-8.5 text-xs font-medium"
                        >
                            <Settings className="size-3.5 text-muted-foreground" />
                            Meta Config
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsChecklistOpen(true)}
                            className="gap-1.5 h-8.5 text-xs font-medium"
                        >
                            <HelpCircle className="size-3.5 text-muted-foreground" />
                            Checklist
                        </Button>
                        <Button
                            size="sm"
                            onClick={handleConnectClick}
                            disabled={connecting}
                            className="bg-gradient-to-r from-[#e1306c] to-[#c13584] hover:opacity-95 text-white gap-1.5 h-8.5 px-3.5 text-xs shadow-sm font-semibold"
                        >
                            <Plus className="size-3.5" />
                            {connecting ? 'Connecting...' : 'Connect Instagram'}
                        </Button>
                    </div>
                </div>

                {/* Compact Overview Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-border/80 bg-card p-3.5 flex items-center justify-between shadow-2xs">
                        <div>
                            <p className="text-[11px] font-medium text-muted-foreground">Connected Accounts</p>
                            <p className="text-lg font-extrabold text-foreground mt-0.5">{accounts.length}</p>
                        </div>
                        <div className="size-9 rounded-lg bg-pink-500/10 text-pink-600 flex items-center justify-center">
                            <Instagram className="size-4.5" />
                        </div>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-card p-3.5 flex items-center justify-between shadow-2xs">
                        <div>
                            <p className="text-[11px] font-medium text-muted-foreground">Active Bots</p>
                            <p className="text-lg font-extrabold text-emerald-600 mt-0.5">
                                {accounts.filter((a) => a.status === 'active').length}
                            </p>
                        </div>
                        <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 className="size-4.5" />
                        </div>
                    </div>
                    <div className="rounded-xl border border-pink-500/20 bg-gradient-to-r from-pink-500/[0.06] to-purple-500/[0.04] p-3.5 flex items-center justify-between shadow-2xs">
                        <div className="min-w-0 pr-2">
                            <p className="text-xs font-bold text-foreground truncate">Automation Rules</p>
                            <p className="text-[11px] text-muted-foreground truncate">Configure Comment-to-DM &amp; keywords</p>
                        </div>
                        <Button size="sm" variant="outline" className="h-7.5 text-[11px] font-semibold gap-1 border-pink-500/30 text-pink-600 hover:bg-pink-500/10 shrink-0" asChild>
                            <Link href="/instagram/automations">
                                <Zap className="size-3" />
                                Bot Rules
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Popup Blocked Warning Banner */}
                {blockedPopupUrl && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="flex items-start gap-2.5">
                            <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-bold text-foreground">Browser Popup Was Blocked</p>
                                <p className="text-muted-foreground text-[11px]">
                                    Please allow Pop-ups &amp; Notifications in your browser address bar, or click the button to open the login window directly.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Button
                                size="sm"
                                className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-1.5"
                                onClick={() => {
                                    window.open(blockedPopupUrl, '_blank', 'noopener,noreferrer');
                                    setBlockedPopupUrl(null);
                                }}
                            >
                                <ExternalLink className="size-3.5" />
                                Open Login Window
                            </Button>
                        </div>
                    </div>
                )}

                {/* Connected Accounts List */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                            <span>Connected Accounts</span>
                            <Badge variant="secondary" className="text-[11px] px-2 py-0">
                                {accounts.length}
                            </Badge>
                        </h2>
                    </div>

                    {accounts.length === 0 ? (
                        <Card className="border-dashed border-2 border-border">
                            <CardContent className="flex flex-col items-center justify-center p-12 text-center">
                                <div className="size-14 rounded-2xl bg-gradient-to-tr from-[#f09433]/15 via-[#dc2743]/15 to-[#bc1888]/15 flex items-center justify-center text-pink-600 mb-3">
                                    <Instagram className="size-7" />
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    No Instagram Accounts Connected
                                </h3>
                                <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1 mb-4 leading-relaxed">
                                    Connect your Instagram Professional or Creator account to start automating replies on comments, reels, and direct messages.
                                </p>
                                <Button
                                    onClick={handleConnectClick}
                                    disabled={connecting}
                                    className="bg-gradient-to-r from-[#e1306c] to-[#c13584] hover:opacity-95 text-white text-xs font-semibold gap-1.5 h-9 px-4 shadow-sm"
                                >
                                    <Instagram className="size-4" />
                                    Connect Your First Account
                                </Button>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {accounts.map((account) => {
                                const isActive = account.status === 'active';
                                const isPaused = account.status === 'paused';

                                return (
                                    <Card key={account.id} className="py-0 gap-0 border-border/80 overflow-hidden hover:shadow-md transition-all bg-card">
                                        {/* Top Instagram Accent Strip */}
                                        <div className={`h-1 w-full ${isActive ? 'bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888]' : isPaused ? 'bg-amber-400' : 'bg-destructive'}`} />

                                        <CardHeader className="p-4 pb-3 flex flex-row items-center justify-between space-y-0 gap-2">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="relative shrink-0">
                                                    {account.profile_picture_url ? (
                                                        <img
                                                            src={account.profile_picture_url}
                                                            alt={account.username}
                                                            className="size-11 rounded-full object-cover ring-2 ring-pink-500/30 ring-offset-2 ring-offset-background"
                                                        />
                                                    ) : (
                                                        <div className="size-11 rounded-full bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] flex items-center justify-center text-white font-bold text-base ring-2 ring-pink-500/20 ring-offset-2 ring-offset-background">
                                                            {account.username.charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                    <span
                                                        className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-card ${
                                                            isActive ? 'bg-emerald-500' : isPaused ? 'bg-amber-500' : 'bg-destructive'
                                                        }`}
                                                    />
                                                </div>
                                                <div className="min-w-0">
                                                    <CardTitle className="text-sm font-bold truncate flex items-center gap-1.5">
                                                        <span>@{account.username}</span>
                                                    </CardTitle>
                                                    <CardDescription className="text-[11px] truncate font-mono text-muted-foreground/80">
                                                        ID: {account.ig_user_id}
                                                    </CardDescription>
                                                </div>
                                            </div>

                                            <Badge
                                                variant="outline"
                                                className={`text-[10px] font-bold uppercase shrink-0 ${
                                                    isActive
                                                        ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                                                        : isPaused
                                                        ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                                                        : 'bg-red-500/10 text-red-600 border-red-500/30'
                                                }`}
                                            >
                                                {account.status.replace('_', ' ')}
                                            </Badge>
                                        </CardHeader>

                                        <CardContent className="p-4 pt-1 space-y-3 text-xs">
                                            {/* Clean 2-col Health & Status Grid */}
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="rounded-lg bg-muted/40 border border-border/50 p-2">
                                                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                        <Clock className="size-3 text-emerald-600" /> Token
                                                    </span>
                                                    <p className={`text-[11px] font-bold mt-0.5 truncate ${account.is_expiring_soon ? 'text-amber-600' : 'text-foreground'}`}>
                                                        {account.days_until_token_expiry !== null
                                                            ? `${account.days_until_token_expiry}d left`
                                                            : 'Active'}
                                                    </p>
                                                </div>
                                                <div className="rounded-lg bg-muted/40 border border-border/50 p-2">
                                                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                        <Radio className="size-3 text-pink-600" /> Last Webhook
                                                    </span>
                                                    <p className="text-[11px] font-semibold text-foreground mt-0.5 truncate" title={account.last_webhook_at}>
                                                        {account.last_webhook_at}
                                                    </p>
                                                </div>
                                            </div>

                                            {account.last_error && (
                                                <div className="flex items-start gap-1.5 p-2 rounded-lg bg-destructive/10 text-destructive text-[11px]">
                                                    <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
                                                    <span className="leading-tight line-clamp-2">{account.last_error}</span>
                                                </div>
                                            )}

                                            {/* Action buttons */}
                                            <div className="flex items-center gap-1.5 pt-2 border-t border-border/60">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 text-[11px] gap-1.5 flex-1 font-semibold border-pink-500/20 hover:bg-pink-500/10 hover:text-pink-600"
                                                    onClick={() => setTestModalAccount(account)}
                                                >
                                                    <Send className="size-3 text-pink-600" />
                                                    Test DM
                                                </Button>

                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className={`h-8 text-[11px] gap-1 px-2.5 font-medium ${isPaused ? 'text-emerald-600 border-emerald-500/30' : 'text-muted-foreground'}`}
                                                    onClick={() => handleToggleBot(account.id)}
                                                    title={isPaused ? 'Resume automated replies' : 'Pause automated replies'}
                                                >
                                                    {isPaused ? <Play className="size-3" /> : <Pause className="size-3" />}
                                                    {isPaused ? 'Resume' : 'Pause'}
                                                </Button>

                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                                    onClick={() => setDisconnectAccount(account)}
                                                    title="Disconnect account"
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Compact Webhook Endpoint & Meta Setup Bar */}
                <Card className="border-border/80 bg-muted/20">
                    <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                        <div className="space-y-0.5">
                            <CardTitle className="text-xs font-bold flex items-center gap-2 uppercase tracking-wider text-muted-foreground">
                                <Shield className="size-3.5 text-emerald-600" />
                                Meta Instagram Webhook Endpoint
                            </CardTitle>
                            <CardDescription className="text-[11px]">
                                Verified HTTPS callback for live DMs &amp; comments.
                            </CardDescription>
                        </div>
                        <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                            HTTPS Ready
                        </Badge>
                    </CardHeader>
                    <CardContent className="p-4 pt-2 space-y-3 text-xs">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label className="text-[11px] text-muted-foreground">Webhook Callback URL</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        readOnly
                                        value={webhookUrl}
                                        className="h-8 text-xs font-mono bg-background"
                                    />
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 px-2.5 shrink-0 bg-background"
                                        onClick={() => copyToClipboard(webhookUrl, 'webhook')}
                                    >
                                        {copiedWebhook ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                                    </Button>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label className="text-[11px] text-muted-foreground">Verify Token</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        readOnly
                                        value={verifyToken}
                                        className="h-8 text-xs font-mono bg-background"
                                    />
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 px-2.5 shrink-0 bg-background"
                                        onClick={() => copyToClipboard(verifyToken, 'token')}
                                    >
                                        {copiedToken ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-lg border border-border/70 bg-muted/20 p-3 text-[11px] text-muted-foreground space-y-1">
                            <p className="font-semibold text-foreground">Required Instagram Permissions:</p>
                            <p className="font-mono text-[10px]">
                                instagram_business_basic, instagram_business_manage_messages, instagram_business_manage_comments
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Checklist Dialog (Section 8.2) */}
            <Dialog open={isChecklistOpen} onOpenChange={setIsChecklistOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <Instagram className="size-5 text-pink-600" />
                            Instagram Connection Checklist
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Before connecting, make sure your Instagram account is ready:
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 py-2 text-xs">
                        <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/30">
                            <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-foreground">1. Professional Account (Business or Creator)</p>
                                <p className="text-[11px] text-muted-foreground">
                                    Personal profiles cannot receive API messages. Switch via Instagram App: Settings &gt; Account type and tools &gt; Switch to Professional.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/30">
                            <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-foreground">2. Enable Connected Tools in Instagram</p>
                                <p className="text-[11px] text-muted-foreground">
                                    Instagram App: Settings &gt; Messages &gt; Message controls &gt; Toggle ON "Allow access to messages" under Connected Tools.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/30">
                            <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-foreground">3. Grant All Permissions on Popup</p>
                                <p className="text-[11px] text-muted-foreground">
                                    When the Instagram popup opens, keep all requested permissions (Messages, Comments) checked so the bot can respond.
                                </p>
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            onClick={() => {
                                setIsChecklistOpen(false);
                                handleConnectClick();
                            }}
                            className="bg-gradient-to-r from-[#e1306c] to-[#c13584] hover:opacity-95 text-white text-xs font-semibold gap-1.5 w-full sm:w-auto"
                        >
                            <Instagram className="size-3.5" />
                            I'm Ready &mdash; Connect Instagram
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Test Message Dialog */}
            <Dialog open={Boolean(testModalAccount)} onOpenChange={(open) => !open && setTestModalAccount(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <Send className="size-4 text-pink-600" />
                            Send Test Direct Message
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Verify sending DMs from @{testModalAccount?.username} to a recipient user.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSendTestMessage} className="space-y-3 py-2 text-xs">
                        <div className="space-y-1">
                            <Label className="text-xs">Recipient Instagram Scoped ID (IGSID)</Label>
                            <Input
                                required
                                placeholder="e.g. 17841400000000000 or Instagram ID"
                                value={testRecipient}
                                onChange={(e) => setTestRecipient(e.target.value)}
                                className="h-8 text-xs font-mono"
                            />
                            <p className="text-[10px] text-muted-foreground">
                                Instagram API requires an account that has previously messaged your Instagram account within the 24h window.
                            </p>
                        </div>

                        <div className="space-y-1">
                            <Label className="text-xs">Test Message Text</Label>
                            <Input
                                value={testMessageText}
                                onChange={(e) => setTestMessageText(e.target.value)}
                                className="h-8 text-xs"
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setTestModalAccount(null)}
                                className="h-8 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={sendingTest || !testRecipient.trim()}
                                className="h-8 text-xs bg-pink-600 hover:bg-pink-700 text-white font-semibold"
                            >
                                {sendingTest ? 'Sending...' : 'Send Test DM'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Meta App API Setup Dialog */}
            <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
                <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <Settings className="size-4.5 text-pink-600" />
                            Meta Instagram API App Configuration
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Configure your Meta App ID, Secret, and OAuth Redirect URI for Instagram Login.
                        </DialogDescription>
                    </DialogHeader>

                    {/* Meta "Invalid platform app" Warning / Solution box */}
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
                            <AlertCircle className="size-4" />
                            <span>Meta Setup &amp; Troubleshooting Guide</span>
                        </div>
                        <p className="text-muted-foreground text-[11px] leading-relaxed">
                            If you see <strong>"Invalid platform app"</strong> while connecting, ensure the <strong>Instagram</strong> use case is added and configured in your Meta Developer App.
                        </p>
                        <ol className="list-decimal list-inside space-y-1 text-[11px] text-foreground/90 font-medium">
                            <li>
                                Open your app on{' '}
                                <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer" className="text-blue-600 underline inline-flex items-center gap-1">
                                    developers.facebook.com <ExternalLink className="size-2.5" />
                                </a>
                            </li>
                            <li>Go to <strong>Use cases</strong> &gt; <strong>Manage messaging &amp; content on Instagram</strong> &gt; <strong>Customize</strong>.</li>
                            <li>Under <strong>API setup with Unified login</strong>, create a configuration and copy the <strong>Configuration ID</strong>.</li>
                            <li>Whitelist the <strong>Redirect URI</strong> below in your Meta App settings and save your <strong>App ID</strong> &amp; <strong>App Secret</strong> here.</li>
                        </ol>
                    </div>

                    {/* OAuth Redirect URI Card */}
                    <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold text-foreground">
                                Valid OAuth Redirect URI (Required in Meta)
                            </Label>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToClipboard(redirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/instagram/oauth/callback` : ''), 'redirect')}
                                className="h-6 text-[10px] gap-1 px-2 text-primary"
                            >
                                {copiedRedirect ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                                {copiedRedirect ? 'Copied' : 'Copy URI'}
                            </Button>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            Add this URL in Meta Developer Console under <strong>Facebook Login for Business &gt; Settings &gt; Valid OAuth Redirect URIs</strong> and save:
                        </p>
                        <div className="rounded bg-background p-2 font-mono text-[11px] border border-border select-all break-all text-primary font-medium">
                            {redirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/instagram/oauth/callback` : '')}
                        </div>
                    </div>

                    <form onSubmit={handleSaveSettings} className="space-y-3 pt-1">
                        <div className="space-y-1">
                            <Label className="text-xs font-semibold">
                                Meta / Instagram App ID <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                value={settingsAppId}
                                onChange={(e) => setSettingsAppId(e.target.value)}
                                placeholder="e.g. 1079349601748656"
                                required
                                className="h-8 text-xs font-mono"
                            />
                            <p className="text-[10px] text-muted-foreground">
                                Your Meta App ID from App Settings &gt; Basic (for Unified Login, use your main Meta App ID).
                            </p>
                        </div>

                        <div className="space-y-1">
                            <Label className="text-xs font-semibold">
                                Unified Login Configuration ID (config_id)
                            </Label>
                            <Input
                                value={settingsConfigId}
                                onChange={(e) => setSettingsConfigId(e.target.value)}
                                placeholder="e.g. 1680945400491129 (from API setup with Unified login)"
                                className="h-8 text-xs font-mono"
                            />
                            <p className="text-[10px] text-muted-foreground">
                                Paste the Configuration ID created under Meta App &gt; Use cases &gt; Instagram &gt; API setup with Unified login.
                            </p>
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-semibold">
                                    Instagram / Meta App Secret {!appSecretConfigured && <span className="text-destructive">*</span>}
                                </Label>
                                <span className={`text-[10px] font-semibold ${appSecretConfigured ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {appSecretConfigured ? 'Configured ✓' : 'Not Configured'}
                                </span>
                            </div>
                            <Input
                                type="password"
                                value={settingsAppSecret}
                                onChange={(e) => setSettingsAppSecret(e.target.value)}
                                placeholder={appSecretConfigured ? 'Already configured (leave blank to keep)' : 'Enter Meta App Secret'}
                                required={!appSecretConfigured}
                                className="h-8 text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label className="text-xs font-semibold">
                                Webhook Verify Token
                            </Label>
                            <Input
                                value={settingsVerifyToken}
                                onChange={(e) => setSettingsVerifyToken(e.target.value)}
                                placeholder="sathwara_secret_token_123"
                                className="h-8 text-xs font-mono"
                            />
                        </div>

                        <DialogFooter className="pt-2 gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsSettingsOpen(false)}
                                className="h-8 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={savingSettings || !settingsAppId.trim()}
                                className="h-8 text-xs bg-pink-600 hover:bg-pink-700 text-white font-semibold"
                            >
                                {savingSettings ? 'Saving...' : 'Save Meta Configuration'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Disconnect Confirmation Dialog */}
            <Dialog open={Boolean(disconnectAccount)} onOpenChange={(open) => !open && setDisconnectAccount(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                            <AlertCircle className="size-4.5" />
                            Disconnect Instagram Account?
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Are you sure you want to disconnect <strong>@{disconnectAccount?.username}</strong>?
                            Automated replies on comments and direct messages for this account will stop immediately.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="pt-2 gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDisconnectAccount(null)}
                            className="h-8 text-xs"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            disabled={disconnecting}
                            onClick={handleConfirmDisconnect}
                            className="h-8 text-xs font-semibold"
                        >
                            {disconnecting ? 'Disconnecting...' : 'Yes, Disconnect'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
