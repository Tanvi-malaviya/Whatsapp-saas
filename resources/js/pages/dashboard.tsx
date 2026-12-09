import { useState } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import {
    MessageSquare,
    Bot,
    Send,
    CheckCircle2,
    Clock,
    Zap,
    ShieldCheck,
    Smartphone,
    ExternalLink,
    Copy,
    Check,
    QrCode,
    FileText,
    RefreshCw,
    MessageCircle,
    ChevronRight,
    Radio,
    Sparkles,
    Activity,
    ArrowUpRight,
    Layers,
    CreditCard,
    Crown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { dashboard } from '@/routes';

interface DashboardProps {
    channels?: Array<{
        id: string;
        name: string;
        phone: string;
        phone_id: string;
        quality: string;
        is_default: boolean;
        status: string;
    }>;
    selected_channel_id?: string;
    channel: {
        id?: string;
        name: string;
        phone: string;
        phone_id: string;
        waba_id: string;
        status: string;
        quality: string;
        tier: string;
    } | null;
    metrics: {
        total_messages: number;
        inbound_messages: number;
        outbound_messages: number;
        today_sent_messages?: number;
        total_contacts?: number;
        approved_templates?: number;
        crm_conversions?: number;
        active_24h: number;
        total_conversations: number;
        templates_count: number;
        bot_flows_count: number;
    };
    recentConversations: Array<{
        id: string;
        name: string;
        phone: string;
        lastMessage: string;
        time: string;
        unread: number;
        status: string;
        intent: string;
        windowRemaining: string;
    }>;
    metaTemplates: Array<{
        name: string;
        category: string;
        language: string;
        status: string;
        rating?: string;
    }>;
    botFlows: Array<{
        id: string;
        name: string;
        trigger: string;
        status: string;
        description: string;
    }>;
    isSubscriptionActive?: boolean;
    subscriptionStatus?: string;
    planName?: string;
    planExpiresAt?: string | null;
}

export default function Dashboard({
    channels = [],
    selected_channel_id = 'all',
    channel,
    metrics = {
        total_messages: 0,
        inbound_messages: 0,
        outbound_messages: 0,
        today_sent_messages: 0,
        total_contacts: 0,
        approved_templates: 0,
        crm_conversions: 0,
        active_24h: 0,
        total_conversations: 0,
        templates_count: 0,
        bot_flows_count: 0,
    },
    recentConversations = [],
    metaTemplates = [],
    botFlows = [],
    isSubscriptionActive = false,
    subscriptionStatus = 'pending',
    planName = 'Annual Business Plan',
    planExpiresAt = null,
}: DashboardProps) {
    const { tenant } = usePage().props as any;
    const currentOrg = tenant?.current || {
        name: 'Sathwara InfoTech',
        slug: 'sathwara-infotech',
        role: 'Owner',
        timezone: 'Asia/Kolkata',
    };

    const [showPlanModal, setShowPlanModal] = useState(!isSubscriptionActive || subscriptionStatus === 'pending');
    const [copiedField, setCopiedField] = useState<string | null>(null);
    const defaultPhone = channel?.phone ? channel.phone.replace(/[^0-9]/g, '') : '916352709531';
    const [qrPhone, setQrPhone] = useState(defaultPhone);
    const [qrMessage, setQrMessage] = useState(`Hello ${currentOrg.name}, I want to inquire about your services.`);
    const [activeTab, setActiveTab] = useState('overview');

    const copyToClipboard = (text: string, field: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const waLink = `https://wa.me/${qrPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(qrMessage)}`;

    return (
        <>
            <Head title={`Dashboard - ${currentOrg.name} | WhatsApp Business SaaS`} />

            <div className="flex flex-1 flex-col gap-3.5 p-3.5 sm:p-5 w-full min-w-0 overflow-x-clip font-sans">
                {/* Multi-Number Filter Bar */}
                {channels && channels.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-card border border-border/70 shadow-2xs min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                            <Smartphone className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-xs font-bold text-foreground">Filter by Number:</span>
                            <span className="text-[11px] text-muted-foreground">
                                {selected_channel_id === 'all'
                                    ? `Showing aggregated analytics for all ${channels.length} numbers`
                                    : `Showing metrics for ${channels.find(c => c.id === selected_channel_id)?.phone || 'selected channel'}`}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0 scrollbar-none">
                            <button
                                type="button"
                                onClick={() => router.get('/dashboard', { channel_id: 'all' }, { preserveScroll: true, preserveState: true })}
                                className={`text-xs px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
                                    selected_channel_id === 'all'
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'border border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted'
                                }`}
                            >
                                All Numbers ({channels.length})
                            </button>
                            {channels.map((ch) => (
                                <button
                                    key={ch.id}
                                    type="button"
                                    onClick={() => router.get('/dashboard', { channel_id: ch.id }, { preserveScroll: true, preserveState: true })}
                                    className={`text-xs px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                                        selected_channel_id === ch.id
                                            ? 'bg-emerald-600 text-white shadow-xs'
                                            : 'border border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted'
                                    }`}
                                >
                                    <span className="size-1.5 rounded-full bg-emerald-400"></span>
                                    <span>{ch.phone || ch.name}</span>
                                    {ch.is_default && (
                                        <span className={`text-[9px] px-1 py-0.2 rounded font-mono uppercase ${
                                            selected_channel_id === ch.id ? 'bg-black/20 text-white' : 'bg-muted text-muted-foreground'
                                        }`}>
                                            Default
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Greeting Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <p className="text-xs font-semibold text-[#0d9466]">
                            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                        </p>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-0.5">
                            {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'}, {currentOrg.name || 'Workspace'}
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                            {metrics.active_24h ?? 0} chats are waiting for a reply.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Button variant="outline" size="sm" className="h-9 px-3.5 text-xs font-semibold rounded-lg" asChild>
                            <Link href="/inbox">Open inbox</Link>
                        </Button>
                        <Button size="sm" className="h-9 px-4 text-xs font-semibold bg-[#0d9466] hover:bg-[#0a7a54] text-white rounded-lg gap-1.5" asChild>
                            <Link href="/campaigns">
                                <Send className="size-3.5" />
                                New broadcast
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Dark Green Setup Checklist Banner */}
                {(() => {
                    const steps = [
                        { label: 'Numbers connected', done: channels.length > 0, href: '/whatsapp/connect' },
                        { label: 'Webhook live', done: channels.some((c) => c.status === 'connected'), href: '/whatsapp/connect' },
                        { label: 'Contacts imported', done: (metrics.total_contacts ?? 0) > 0, href: '/contacts' },
                        { label: 'Get a template approved', done: (metrics.approved_templates ?? 0) > 0, href: '/templates' },
                        { label: 'Turn on AI agent', done: (metrics.bot_flows_count ?? 0) > 0, href: '/ai-agent' },
                        { label: 'Connect Instagram', done: false, href: '/instagram/channels' },
                    ];
                    const doneCount = steps.filter((s) => s.done).length;
                    const pct = Math.round((doneCount / steps.length) * 100);
                    return (
                        <div className="rounded-xl bg-[#0b2e22] text-white p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="space-y-2 lg:max-w-sm">
                                <h3 className="text-sm font-bold">
                                    Finish setting up — {doneCount} of {steps.length} done
                                </h3>
                                <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                                    <div className="h-full rounded-full bg-[#10b981] transition-all" style={{ width: `${pct}%` }} />
                                </div>
                                <p className="text-[11px] text-emerald-100/75 leading-relaxed">
                                    Approved templates unlock broadcasts. Turn on the AI agent to answer 24×7.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {steps.map((step, i) => (
                                    <Link
                                        key={step.label}
                                        href={step.href}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                            step.done
                                                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                                                : 'bg-white/10 hover:bg-white/15 text-white/90 border border-white/10'
                                        }`}
                                    >
                                        {step.done ? (
                                            <CheckCircle2 className="size-3.5 text-emerald-400 shrink-0" />
                                        ) : (
                                            <span className="size-4 rounded-full bg-white/15 text-[10px] font-bold flex items-center justify-center shrink-0">
                                                {i + 1}
                                            </span>
                                        )}
                                        <span>{step.label}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    );
                })()}

                {/* 4 Clean KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">Messages this month</span>
                            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                100% synced
                            </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground mt-2 tabular-nums">{metrics.total_messages ?? 0}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                            {metrics.inbound_messages ?? 0} received · {metrics.outbound_messages ?? 0} sent
                        </p>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">Open 24h windows</span>
                            <span className="rounded-md bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-400">
                                Reply free
                            </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground mt-2 tabular-nums">{metrics.active_24h ?? 0}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                            Free replies · {metrics.total_conversations ?? 0} chats total
                        </p>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">Approved templates</span>
                            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                Action
                            </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground mt-2 tabular-nums">{metrics.approved_templates ?? metrics.templates_count ?? 0}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                            Needed to start broadcasts
                        </p>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">Active automations</span>
                            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                Action
                            </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground mt-2 tabular-nums">{metrics.bot_flows_count ?? 0}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                            Bots, keywords and AI agent
                        </p>
                    </div>
                </div>

                {/* 3. Modern 2-Column Command Center */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                    {/* LEFT COLUMN: Activity Command Card (8 cols) */}
                    <div className="lg:col-span-8 space-y-3">
                        <Card className="border-border/80 shadow-sm overflow-hidden rounded-xl bg-card">
                            <Tabs value={activeTab} onValueChange={setActiveTab}>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5 bg-muted/30">
                                    <TabsList className="bg-muted/80 p-0.5 rounded-lg h-7.5">
                                        <TabsTrigger value="overview" className="text-xs font-semibold px-3 py-1 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs">
                                            Live Stream ({recentConversations.length})
                                        </TabsTrigger>
                                        <TabsTrigger value="templates" className="text-xs font-semibold px-3 py-1 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs">
                                            Templates ({metaTemplates.length})
                                        </TabsTrigger>
                                        <TabsTrigger value="bot" className="text-xs font-semibold px-3 py-1 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs">
                                            Bot Flows ({botFlows.length})
                                        </TabsTrigger>
                                    </TabsList>

                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => window.location.reload()}
                                        className="h-7 text-xs font-medium px-2.5 text-muted-foreground hover:text-foreground self-end sm:self-auto gap-1.5"
                                    >
                                        <RefreshCw className="size-3" />
                                        Refresh Feed
                                    </Button>
                                </div>

                                {/* TAB 1: Live Inbound Stream */}
                                <TabsContent value="overview" className="m-0 p-0">
                                    {recentConversations.length > 0 ? (
                                        <div className="divide-y divide-border/60">
                                            {recentConversations.map((chat, idx) => {
                                                const isClosed = chat.windowRemaining === 'Closed';
                                                return (
                                                    <div
                                                        key={chat.id}
                                                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition-colors"
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                                            <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg font-bold text-xs uppercase ${
                                                                idx % 2 === 0
                                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                                    : 'bg-blue-500/15 text-blue-700 dark:text-blue-400'
                                                            }`}>
                                                                {(chat.name || chat.phone).slice(0, 2)}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span className="text-xs font-bold text-foreground truncate max-w-[160px]">{chat.name}</span>
                                                                    <span className="text-[11px] text-muted-foreground">{chat.phone}</span>
                                                                    <span className="text-[11px] text-muted-foreground">· {chat.time}</span>
                                                                </div>
                                                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                                    {chat.lastMessage}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2 shrink-0">
                                                            <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                                                                isClosed
                                                                    ? 'bg-muted text-muted-foreground'
                                                                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                            }`}>
                                                                {isClosed ? 'Window closed' : `${chat.windowRemaining} left`}
                                                            </span>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-7 px-2.5 text-xs font-semibold rounded-lg"
                                                                asChild
                                                            >
                                                                <Link href={`/inbox?phone=${encodeURIComponent(chat.phone)}`}>
                                                                    {isClosed ? 'Send template' : 'Reply'}
                                                                </Link>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center p-8 text-center space-y-2">
                                            <MessageSquare className="size-8 text-muted-foreground/30" />
                                            <p className="text-sm font-bold text-foreground">No customer conversations yet</p>
                                            <p className="text-xs text-muted-foreground max-w-sm">
                                                Send a message from WhatsApp to <strong className="text-foreground">{channel?.phone || 'your connected number'}</strong> to see live inbound chats appear here.
                                            </p>
                                        </div>
                                    )}
                                </TabsContent>

                                {/* TAB 2: Meta Templates */}
                                <TabsContent value="templates" className="m-0 p-0">
                                    {metaTemplates.length > 0 ? (
                                        <div className="divide-y divide-border/60">
                                            {metaTemplates.map((t) => (
                                                <div key={t.name} className="flex items-center justify-between px-4 py-3 hover:bg-muted/30">
                                                    <div className="space-y-0.5">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono text-xs font-bold text-foreground">{t.name}</span>
                                                            <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground uppercase">
                                                                {t.language}
                                                            </span>
                                                        </div>
                                                        <span className="text-xs text-muted-foreground">
                                                            Category: <strong className="text-foreground font-semibold">{t.category}</strong>
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-2.5">
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                                            <CheckCircle2 className="size-3" /> {t.status}
                                                        </span>
                                                        <Button size="sm" variant="outline" className="h-7 text-xs font-semibold px-2.5 border-border" asChild>
                                                            <Link href="/campaigns">Use Template</Link>
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-8 text-center text-muted-foreground text-xs">
                                            No templates synced. Visit <Link href="/campaigns" className="text-emerald-600 underline font-semibold">Campaigns</Link> to create or sync Meta templates.
                                        </div>
                                    )}
                                </TabsContent>

                                {/* TAB 3: Bot Workflows */}
                                <TabsContent value="bot" className="m-0 p-4">
                                    {botFlows.length > 0 ? (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {botFlows.map((flow) => (
                                                <div key={flow.id} className="rounded-xl border border-border/80 p-3.5 space-y-2 bg-muted/20 hover:border-emerald-500/40 transition-colors">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-bold text-foreground">{flow.name}</span>
                                                        <Badge className="bg-emerald-600 text-white text-[10px] font-bold py-0 px-2 uppercase">{flow.status}</Badge>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground line-clamp-2">{flow.description}</p>
                                                    <div className="flex items-center justify-between pt-1 text-xs">
                                                        <span className="text-muted-foreground">Trigger: <strong className="text-foreground">{flow.trigger}</strong></span>
                                                        <Button variant="ghost" size="sm" className="h-6.5 text-xs px-2 text-emerald-600 font-semibold" asChild>
                                                            <Link href="/bot">Configure →</Link>
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-6 text-center">
                                            <Bot className="size-7 mx-auto text-muted-foreground/40 mb-1.5" />
                                            <p className="text-xs font-bold text-foreground">No Bot Workflows Configured Yet</p>
                                            <Button size="sm" className="mt-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold h-7.5 px-3" asChild>
                                                <Link href="/bot">+ Create Bot Workflow</Link>
                                            </Button>
                                        </div>
                                    )}
                                </TabsContent>
                            </Tabs>
                        </Card>
                    </div>

                    {/* RIGHT COLUMN: Official Meta Channel Widget & Test QR (4 cols) */}
                    <div className="lg:col-span-4 space-y-3.5 lg:sticky lg:top-4">
                        {/* 1. Official Verified Meta Channel Passport */}
                        {channel ? (
                            <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/[0.08] to-card p-4 shadow-sm space-y-3">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                                    <div className="flex items-center gap-2">
                                        <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                                            <ShieldCheck className="size-4" />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-extrabold text-foreground tracking-tight">
                                                {channel.name}
                                            </h3>
                                            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                                                Verified Cloud WABA
                                            </span>
                                        </div>
                                    </div>
                                    <Badge className="bg-emerald-600 text-white text-[11px] font-bold border-0 py-0.5 px-2">
                                        {channel.phone}
                                    </Badge>
                                </div>

                                <div className="space-y-2 text-xs">
                                    <div className="flex items-center justify-between border-b border-border/40 pb-1.5 font-mono">
                                        <span className="text-muted-foreground font-sans">Phone ID:</span>
                                        <div className="flex items-center gap-1.5">
                                            <code className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">{channel.phone_id}</code>
                                            <button onClick={() => copyToClipboard(channel.phone_id, 'phoneId')} className="text-muted-foreground hover:text-emerald-600 transition-colors p-0.5" title="Copy Phone ID">
                                                {copiedField === 'phoneId' ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between border-b border-border/40 pb-1.5 font-mono">
                                        <span className="text-muted-foreground font-sans">WABA ID:</span>
                                        <div className="flex items-center gap-1.5">
                                            <code className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">{channel.waba_id}</code>
                                            <button onClick={() => copyToClipboard(channel.waba_id, 'wabaId')} className="text-muted-foreground hover:text-emerald-600 transition-colors p-0.5" title="Copy WABA ID">
                                                {copiedField === 'wabaId' ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-1">
                                        <span className="text-muted-foreground">Webhook Listener:</span>
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                            <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
                                            200 OK Listening
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-xl border border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20 p-4">
                                <div className="flex items-center gap-2.5">
                                    <Radio className="size-5 text-amber-600 animate-pulse shrink-0" />
                                    <div>
                                        <h4 className="text-xs font-bold text-foreground">No Channel Connected</h4>
                                        <p className="text-[11px] text-muted-foreground">Connect a WhatsApp Business number to start receiving live chats.</p>
                                    </div>
                                </div>
                                <Button size="sm" className="w-full mt-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold h-7.5" asChild>
                                    <Link href="/whatsapp/connect">+ Connect WhatsApp Number</Link>
                                </Button>
                            </div>
                        )}

                        {/* Sales Pipeline Card */}
                        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-sm space-y-3">
                            <h3 className="text-sm font-bold text-foreground">Sales pipeline</h3>
                            <div className="space-y-2.5">
                                {[
                                    { label: 'New lead', count: metrics.crm_conversions ?? metrics.total_conversations, color: 'bg-blue-500' },
                                    { label: 'Qualified', count: 0, color: 'bg-purple-500' },
                                    { label: 'Proposal sent', count: 0, color: 'bg-amber-500' },
                                    { label: 'Deal won', count: 0, color: 'bg-emerald-500' },
                                ].map((stage) => {
                                    const max = Math.max(metrics.crm_conversions ?? metrics.total_conversations, 1);
                                    const pct = Math.min(100, Math.round((stage.count / max) * 100));
                                    return (
                                        <div key={stage.label} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-medium text-foreground">{stage.label}</span>
                                                <span className="font-bold text-foreground">{stage.count}</span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${stage.color} transition-all`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <Link
                                href="/crm/pipeline"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 pt-1"
                            >
                                Open lead pipeline →
                            </Link>
                        </div>

                        {/* 2. Interactive Test QR & Click-to-Chat Widget */}
                        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-sm text-center space-y-3">
                            <div className="flex items-center justify-between border-b border-border/50 pb-2">
                                <div className="flex items-center gap-1.5">
                                    <QrCode className="size-4 text-emerald-600" />
                                    <h4 className="text-xs font-bold text-foreground">
                                        Scan & Test Chat
                                    </h4>
                                </div>
                                <span className="text-[10px] text-muted-foreground font-semibold">Direct wa.me</span>
                            </div>

                            <div className="relative mx-auto size-32 rounded-xl border border-emerald-500/20 bg-white p-2 shadow-xs">
                                <img
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=130x130&data=${encodeURIComponent(waLink)}`}
                                    alt="WhatsApp QR Code"
                                    className="size-full object-contain"
                                    loading="lazy"
                                />
                            </div>

                            <p className="text-[11px] text-muted-foreground max-w-xs mx-auto">
                                Scan with any camera to instantly test inbound chats with <strong className="text-foreground">{channel?.phone || qrPhone}</strong>
                            </p>

                            <div className="flex items-center gap-2 pt-1">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => copyToClipboard(waLink, 'walink')}
                                    className="h-7 text-xs font-semibold flex-1 px-2 gap-1 border-border"
                                >
                                    {copiedField === 'walink' ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                                    Copy Link
                                </Button>
                                <Button
                                    size="sm"
                                    className="h-7 text-xs font-semibold flex-1 px-2 bg-emerald-600 hover:bg-emerald-500 text-white gap-1 shadow-2xs"
                                    asChild
                                >
                                    <a href={waLink} target="_blank" rel="noreferrer">
                                        <ExternalLink className="size-3" />
                                        Chat Now
                                    </a>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Purchase Plan Popup Modal (Shown when subscription is pending) */}
            <Dialog open={showPlanModal} onOpenChange={setShowPlanModal}>
                <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-lg p-6">
                    <DialogHeader className="text-center sm:text-left">
                        <div className="flex items-center gap-2 mb-1">
                            <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                                <Crown className="size-5" />
                            </div>
                            <Badge variant="outline" className="text-[10px] font-bold border-amber-500/30 text-amber-600 uppercase tracking-wider">
                                Welcome Offer
                            </Badge>
                        </div>
                        <DialogTitle className="text-lg font-bold text-foreground">
                            Activate Your WhatsApp Business Plan
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground pt-1 leading-relaxed">
                            Unlock official Meta WhatsApp Cloud API connectivity, unlimited inbound customer chats, automated bot flows, and high-volume broadcasts for your business.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="my-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2.5">
                        <div className="flex items-baseline justify-between">
                            <span className="text-xs font-bold text-foreground uppercase tracking-wider">Annual Business Plan</span>
                            <div className="text-right">
                                <span className="text-xl font-extrabold text-foreground">₹9,999</span>
                                <span className="text-[11px] text-muted-foreground"> / year</span>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-foreground/90 pt-1">
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                                <span>Meta Cloud API Integration</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                                <span>Unlimited Inbound Chats</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                                <span>Broadcasts &amp; CSV Uploads</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                                <span>AI Bot &amp; Flow Builder</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowPlanModal(false)}
                            className="flex-1 h-9 text-xs font-medium cursor-pointer"
                        >
                            Explore Dashboard First
                        </Button>
                        <Button
                            asChild
                            size="sm"
                            className="flex-1 h-9 text-xs bg-[#47b672] hover:bg-[#3ca062] text-white font-semibold cursor-pointer shadow-xs gap-1.5"
                        >
                            <Link href="/subscription">
                                <CreditCard className="size-3.5" />
                                Purchase Plan Now
                            </Link>
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
