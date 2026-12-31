import {
    Sun,
    Moon,
    LayoutGrid,
    MessageSquare,
    CheckSquare,
    Radio,
    Send,
    FileText,
    Megaphone,
    ShoppingBag,
    GitBranch,
    Zap,
    Sparkles,
    Users,
    Layers,
    Kanban,
    BarChart3,
    Terminal,
    History,
    Briefcase,
    CreditCard,
    Wallet,
    Settings,
    Code2,
    HelpCircle,
    Search,
    type LucideIcon,
} from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { WhatsAppStatusPill } from '@/components/whatsapp-status-pill';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import { useAppearance } from '@/hooks/use-appearance';
import type { BreadcrumbItem as BreadcrumbItemType, User } from '@/types';
import { useEffect, useState } from 'react';
import { router, usePage } from '@inertiajs/react';

interface PageHeaderMeta {
    title: string;
    shortTitle?: string;
    icon: LucideIcon;
    iconClass?: string;
}

function resolvePageHeaderMeta(url: string): PageHeaderMeta | null {
    const path = url.split('?')[0].replace(/\/$/, '') || '/';

    const exactMap: Record<string, PageHeaderMeta> = {
        '/dashboard': { title: 'Dashboard', shortTitle: 'Dashboard', icon: LayoutGrid, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/inbox': { title: 'Shared Inbox', shortTitle: 'Inbox', icon: MessageSquare, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/chat/stages': { title: 'Chat Lead Stages', shortTitle: 'Stages', icon: CheckSquare, iconClass: 'text-blue-600 dark:text-blue-400' },
        '/whatsapp/connect': { title: 'WhatsApp Channels', shortTitle: 'Channels', icon: Radio, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/channels': { title: 'WhatsApp Channels', shortTitle: 'Channels', icon: Radio, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/campaigns': { title: 'WhatsApp Broadcasts & Campaigns', shortTitle: 'Broadcasts', icon: Send, iconClass: 'text-primary' },
        '/templates': { title: 'Meta Message Templates', shortTitle: 'Templates', icon: FileText, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/campaigns/ads': { title: 'WhatsApp Ads (CTWA)', shortTitle: 'Ads', icon: Megaphone, iconClass: 'text-purple-600 dark:text-purple-400' },
        '/commerce': { title: 'WhatsApp Commerce & Catalog', shortTitle: 'Commerce', icon: ShoppingBag, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/flows': { title: 'WhatsApp Bot', shortTitle: 'Bot', icon: GitBranch, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/auto-responder': { title: 'WhatsApp Auto Responder', shortTitle: 'Responder', icon: Zap, iconClass: 'text-amber-500' },
        '/ai-agent': { title: 'WhatsApp AI Agent', shortTitle: 'AI Agent', icon: Sparkles, iconClass: 'text-purple-600 dark:text-purple-400' },
        '/bot': { title: 'WhatsApp Bot', shortTitle: 'Bot', icon: GitBranch, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/contacts': { title: 'Contacts & CRM Directory', shortTitle: 'Contacts', icon: Users, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/segments': { title: 'Contact Segments', shortTitle: 'Segments', icon: Layers, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/crm/pipeline': { title: 'CRM Lead Pipeline', shortTitle: 'Pipeline', icon: Kanban, iconClass: 'text-indigo-600 dark:text-indigo-400' },
        '/reports': { title: 'Analytics & Meta Costs', shortTitle: 'Analytics', icon: BarChart3, iconClass: 'text-blue-600 dark:text-blue-400' },
        '/analytics/meta-costs': { title: 'Analytics & Meta Costs', shortTitle: 'Analytics', icon: BarChart3, iconClass: 'text-blue-600 dark:text-blue-400' },
        '/insights/system-logs': { title: 'System & Webhook Logs', shortTitle: 'Logs', icon: Terminal, iconClass: 'text-cyan-600 dark:text-cyan-400' },
        '/chat/history': { title: 'Message History', shortTitle: 'History', icon: History, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/agent/dashboard': { title: 'Partner Portal', shortTitle: 'Partner', icon: Briefcase, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/agent': { title: 'Partner Portal', shortTitle: 'Partner', icon: Briefcase, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/subscription': { title: 'Subscription', shortTitle: 'Plan', icon: CreditCard, iconClass: 'text-primary' },
        '/wallet': { title: 'Messaging Wallet', shortTitle: 'Wallet', icon: Wallet, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/developers': { title: 'API & Developer Docs', shortTitle: 'Developers', icon: Code2, iconClass: 'text-emerald-600 dark:text-emerald-400' },
        '/help': { title: 'Help & Knowledge Center', shortTitle: 'Help', icon: HelpCircle, iconClass: 'text-primary' },
    };

    if (exactMap[path]) {
        return exactMap[path];
    }

    if (path.startsWith('/settings/')) {
        return { title: 'Settings', icon: Settings, iconClass: 'text-muted-foreground' };
    }

    if (/^\/campaigns\/[^/]+\/analytics$/.test(path)) {
        return { title: 'Campaign Analytics', icon: BarChart3, iconClass: 'text-primary' };
    }

    return null;
}

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { url, props } = usePage();
    const { whatsapp, auth } = props as {
        whatsapp?: {
            isConnected: boolean;
            count?: number;
            activeChannelId?: string;
            activeChannelName?: string;
            phoneNumber?: string;
            name?: string;
            channels?: Array<{
                id: string;
                name: string;
                phoneNumber: string;
                isDefault: boolean;
                quality: string;
            }>;
        };
        auth?: { user?: User };
    };
    const getInitials = useInitials();
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const initialSearch = new URLSearchParams(url.split('?')[1] || '').get('search') || '';
    const [globalSearch, setGlobalSearch] = useState(initialSearch);

    useEffect(() => {
        const currentParam = new URLSearchParams(url.split('?')[1] || '').get('search') || '';
        setGlobalSearch(currentParam);
    }, [url]);
    const pageMeta = resolvePageHeaderMeta(url);
    const PageIcon = pageMeta?.icon;

    const toggleTheme = () => {
        updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark');
    };

    return (
        <header className="flex h-14 sm:h-16 shrink-0 items-center justify-between gap-1.5 sm:gap-3 border-b border-sidebar-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 px-2.5 sm:px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-5 sticky top-0 z-20 min-w-0">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
                <SidebarTrigger className="-ml-1 shrink-0" />
                {/* Global Searchbar (hidden on /inbox) */}
                {url.startsWith('/inbox') ? (
                    <h1 className="text-sm sm:text-base font-bold text-foreground truncate">
                        Shared inbox
                    </h1>
                ) : (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const q = globalSearch.trim();
                            if (q) {
                                const currentPath = url.split('?')[0] || '/contacts';
                                router.get(currentPath, { search: q }, { preserveState: true, replace: true });
                            }
                        }}
                        className="flex items-center relative flex-1 max-w-xl"
                    >
                        <Search className="absolute left-3.5 size-4 text-muted-foreground pointer-events-none" />
                        <input
                            type="text"
                            value={globalSearch}
                            onChange={(e) => {
                                const val = e.target.value;
                                setGlobalSearch(val);
                                const q = val.trim();
                                const currentPath = url.split('?')[0] || '/contacts';
                                if (q) {
                                    router.get(currentPath, { search: q }, { preserveState: true, replace: true });
                                } else {
                                    router.get(currentPath, {}, { preserveState: true, replace: true });
                                }
                            }}
                            placeholder="Search contacts, chats, templates..."
                            className="w-full rounded-xl border border-border/80 bg-muted/40 pl-10 pr-16 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-emerald-600"
                        />
                        {globalSearch && (
                            <button
                                type="button"
                                onClick={() => {
                                    setGlobalSearch('');
                                    const currentPath = url.split('?')[0] || '/contacts';
                                    router.get(currentPath, {}, { preserveState: true, replace: true });
                                }}
                                className="absolute right-10 text-muted-foreground hover:text-foreground text-xs px-1"
                                aria-label="Clear search"
                            >
                                ✕
                            </button>
                        )}
                        <kbd className="hidden lg:inline-flex items-center gap-0.5 absolute right-3 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            ⌘K
                        </kbd>
                    </form>
                )}
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
                <WhatsAppStatusPill
                    isConnected={whatsapp?.isConnected ?? false}
                    count={whatsapp?.count ?? (whatsapp?.isConnected ? 1 : 0)}
                    activeChannelId={whatsapp?.activeChannelId}
                    activeChannelName={whatsapp?.activeChannelName}
                    phoneNumber={whatsapp?.phoneNumber}
                    channels={whatsapp?.channels}
                />

                {/* Light / Dark Mode Toggle */}
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex size-7 sm:size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-all cursor-pointer shadow-2xs shrink-0"
                    title={resolvedAppearance === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    aria-label="Toggle theme"
                >
                    {resolvedAppearance === 'dark' ? (
                        <Sun className="size-3.5 sm:size-4 text-amber-400" />
                    ) : (
                        <Moon className="size-3.5 sm:size-4 text-slate-700" />
                    )}
                </button>

                {auth?.user && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-primary/40 transition-all focus:outline-none cursor-pointer shrink-0"
                                title={`${auth.user.name} - Profile & Logout`}
                            >
                                <Avatar className="size-7 sm:size-8 overflow-hidden rounded-full border border-border">
                                    <AvatarImage src={auth.user.avatar} alt={auth.user.name} />
                                    <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                                        {getInitials(auth.user.name)}
                                    </AvatarFallback>
                                </Avatar>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-56" align="end">
                            <UserMenuContent user={auth.user} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    );
}
