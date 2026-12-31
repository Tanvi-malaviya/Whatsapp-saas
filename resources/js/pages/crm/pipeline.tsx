import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Kanban,
    Plus,
    Search,
    IndianRupee,
    Calendar,
    Phone,
    ArrowRight,
    Filter,
    CheckCircle2,
    Clock,
    AlertCircle,
    User,
    Sparkles,
    Trash2,
    MessageSquare,
    MoreVertical,
    TrendingUp,
    Briefcase,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Lead {
    id: string;
    contact_name: string;
    contact_phone: string;
    stage: string;
    deal_value: number;
    followup_date: string | null;
    lead_source: string;
    city: string;
    email: string;
    last_message_at: string;
}

interface StageStats {
    count: number;
    total_value: number;
}

interface PipelineProps {
    leads: Lead[];
    stages: string[];
    stageStats: Record<string, StageStats>;
    teamUsers: Array<{ id: number; name: string; email: string }>;
    totalPipelineValue: number;
}

const STANDARD_SOURCES = [
    'WhatsApp Inbound',
    'Website Inbound',
    'WhatsApp Broadcast',
    'Catalog Inbound',
    'Referral',
    'Google Ad Campaign',
    'Cold Outreach',
    'Meta Ads',
];

const STAGE_CONFIG: Record<string, { color: string; border: string; bg: string; badge: string }> = {
    New: {
        color: 'text-blue-500',
        border: 'border-blue-500/30',
        bg: 'bg-blue-500/5',
        badge: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    },
    Contacted: {
        color: 'text-indigo-500',
        border: 'border-indigo-500/30',
        bg: 'bg-indigo-500/5',
        badge: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    },
    Interested: {
        color: 'text-purple-500',
        border: 'border-purple-500/30',
        bg: 'bg-purple-500/5',
        badge: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
    },
    Qualified: {
        color: 'text-cyan-500',
        border: 'border-cyan-500/30',
        bg: 'bg-cyan-500/5',
        badge: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
    },
    Negotiation: {
        color: 'text-amber-500',
        border: 'border-amber-500/30',
        bg: 'bg-amber-500/5',
        badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    },
    Won: {
        color: 'text-emerald-500',
        border: 'border-emerald-500/30',
        bg: 'bg-emerald-500/5',
        badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    },
    Lost: {
        color: 'text-rose-500',
        border: 'border-rose-500/30',
        bg: 'bg-rose-500/5',
        badge: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    },
};

export default function PipelinePage({
    leads: initialLeads = [],
    stages = ['New', 'Contacted', 'Interested', 'Qualified', 'Negotiation', 'Won', 'Lost'],
    stageStats: initialStats = {},
    teamUsers = [],
    totalPipelineValue = 0,
}: PipelineProps) {
    const [leads, setLeads] = useState<Lead[]>(initialLeads);
    const { url } = usePage();
    const urlSearch = new URLSearchParams(url.split('?')[1] || '').get('search') || '';
    const [searchTerm, setSearchTerm] = useState(urlSearch);

    React.useEffect(() => {
        setSearchTerm(urlSearch);
    }, [urlSearch]);
    const [selectedSource, setSelectedSource] = useState('all');
    const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
    const [dragOverStage, setDragOverStage] = useState<string | null>(null);

    // Add Lead Modal State
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [newLead, setNewLead] = useState({
        name: '',
        phone: '',
        stage: 'New',
        deal_value: '',
        followup_date: '',
        lead_source: 'WhatsApp Inbound',
        city: '',
        email: '',
    });

    // Edit Deal Modal State
    const [editLead, setEditLead] = useState<Lead | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);

    // Sync on external props change
    React.useEffect(() => {
        setLeads(initialLeads);
    }, [initialLeads]);

    // Format currency in Indian Rupees (₹)
    const formatINR = (val: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(val || 0);
    };

    // Filter leads
    const filteredLeads = leads.filter((lead) => {
        const term = searchTerm.toLowerCase().trim();
        const matchesSearch =
            !term ||
            (lead.contact_name && lead.contact_name.toLowerCase().includes(term)) ||
            (lead.contact_phone && lead.contact_phone.includes(term)) ||
            (lead.city && lead.city.toLowerCase().includes(term)) ||
            (lead.lead_source && lead.lead_source.toLowerCase().includes(term)) ||
            (lead.email && lead.email.toLowerCase().includes(term)) ||
            (lead.stage && lead.stage.toLowerCase().includes(term));

        const matchesSource =
            selectedSource === 'all' ||
            (lead.lead_source && lead.lead_source.toLowerCase() === selectedSource.toLowerCase());

        return matchesSearch && matchesSource;
    });

    const isFiltering = searchTerm.trim().length > 0 || selectedSource !== 'all';
    const boardRef = React.useRef<HTMLDivElement>(null);

    // Auto-scroll board to the very beginning whenever user searches so matching cards are immediately visible
    React.useEffect(() => {
        if (isFiltering && boardRef.current) {
            boardRef.current.scrollTo({ left: 0, behavior: 'smooth' });
        }
    }, [searchTerm, selectedSource, isFiltering]);

    // When searching or filtering, bring stages with matching leads to the FIRST position!
    const displayedStages = React.useMemo(() => {
        if (!isFiltering) {
            return stages;
        }

        const withMatches = stages
            .filter((st) => filteredLeads.some((l) => l.stage === st))
            .sort((a, b) => {
                const countA = filteredLeads.filter((l) => l.stage === a).length;
                const countB = filteredLeads.filter((l) => l.stage === b).length;
                return countB - countA;
            });

        const withoutMatches = stages.filter(
            (st) => !filteredLeads.some((l) => l.stage === st)
        );

        return [...withMatches, ...withoutMatches];
    }, [stages, filteredLeads, isFiltering]);

    // Sort leads inside a stage so direct matches come first at the top
    const sortLeadsByRelevance = (leadList: Lead[]) => {
        if (!searchTerm.trim()) return leadList;
        const q = searchTerm.toLowerCase().trim();
        return [...leadList].sort((a, b) => {
            const aName = (a.contact_name || '').toLowerCase();
            const bName = (b.contact_name || '').toLowerCase();
            const aStarts = aName.startsWith(q) || a.contact_phone.startsWith(q);
            const bStarts = bName.startsWith(q) || b.contact_phone.startsWith(q);
            if (aStarts && !bStarts) return -1;
            if (!aStarts && bStarts) return 1;
            return 0;
        });
    };

    // Drag and Drop handlers
    const handleDragStart = (e: React.DragEvent, leadId: string) => {
        e.dataTransfer.setData('text/plain', leadId);
        setDraggedLeadId(leadId);
    };

    const handleDragOver = (e: React.DragEvent, stage: string) => {
        e.preventDefault();
        setDragOverStage(stage);
    };

    const handleDragLeave = () => {
        setDragOverStage(null);
    };

    const handleDrop = (e: React.DragEvent, targetStage: string) => {
        e.preventDefault();
        setDragOverStage(null);
        const leadId = e.dataTransfer.getData('text/plain') || draggedLeadId;
        if (!leadId) return;

        const lead = leads.find((l) => l.id === leadId);
        if (!lead || lead.stage === targetStage) return;

        // Optimistic UI update
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, stage: targetStage } : l))
        );

        // Server update
        router.post(
            '/crm/pipeline/move',
            {
                conversation_id: leadId,
                stage: targetStage,
            },
            {
                preserveScroll: true,
                preserveState: true,
            }
        );
        setDraggedLeadId(null);
    };

    // Quick stage change via dropdown
    const handleQuickMove = (leadId: string, newStage: string) => {
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, stage: newStage } : l))
        );
        router.post(
            '/crm/pipeline/move',
            {
                conversation_id: leadId,
                stage: newStage,
            },
            { preserveScroll: true }
        );
    };

    // Save New Lead
    const handleAddLead = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/crm/pipeline/lead',
            {
                name: newLead.name,
                phone: newLead.phone,
                stage: newLead.stage,
                deal_value: newLead.deal_value ? parseFloat(newLead.deal_value) : 0,
                followup_date: newLead.followup_date || null,
                lead_source: newLead.lead_source,
                city: newLead.city,
                email: newLead.email,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsAddOpen(false);
                    setNewLead({
                        name: '',
                        phone: '',
                        stage: 'New',
                        deal_value: '',
                        followup_date: '',
                        lead_source: 'WhatsApp Inbound',
                        city: '',
                        email: '',
                    });
                },
            }
        );
    };

    // Save Edit Deal
    const handleSaveEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editLead) return;

        router.post(
            '/crm/pipeline/move',
            {
                conversation_id: editLead.id,
                stage: editLead.stage,
                deal_value: editLead.deal_value,
                followup_date: editLead.followup_date,
                lead_source: editLead.lead_source,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setLeads((prev) =>
                        prev.map((l) => (l.id === editLead.id ? { ...l, ...editLead } : l))
                    );
                    setIsEditOpen(false);
                },
            }
        );
    };

    // Delete lead
    const handleDeleteLead = (id: string) => {
        if (!confirm('Are you sure you want to remove this lead from the pipeline?')) return;
        router.delete(`/crm/pipeline/lead/${id}`, { preserveScroll: true });
    };

    // Follow-up status check
    const getFollowupBadge = (dateStr: string | null) => {
        if (!dateStr) return null;
        const target = new Date(dateStr);
        const now = new Date();
        const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            return (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-500/10 px-2 py-0.5 rounded-full">
                    <AlertCircle className="size-3" /> Overdue
                </span>
            );
        } else if (diffDays === 0) {
            return (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full">
                    <Clock className="size-3" /> Due Today
                </span>
            );
        } else {
            return (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    <Calendar className="size-3" /> in {diffDays}d
                </span>
            );
        }
    };

    const sources = Array.from(
        new Set([
            ...STANDARD_SOURCES,
            ...leads.map((l) => l.lead_source).filter(Boolean),
        ])
    );
    const wonCount = leads.filter((l) => l.stage === 'Won').length;
    const winRate = leads.length > 0 ? Math.round((wonCount / leads.length) * 100) : 0;

    return (
        <>
            <Head title="CRM Lead Pipeline | Sathwara InfoTech" />

            <div className="flex flex-1 flex-col gap-5 p-4 sm:p-6 max-w-[1600px] mx-auto w-full font-sans min-w-0">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Lead pipeline
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                            See every deal and its value. Drag a card right as the customer moves closer to paying.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 h-9 text-xs shadow-2xs">
                            <span className="text-muted-foreground font-medium">Source</span>
                            <select
                                value={selectedSource}
                                onChange={(e) => setSelectedSource(e.target.value)}
                                className="bg-transparent font-semibold text-foreground focus:outline-none cursor-pointer pr-1"
                            >
                                <option value="all">All sources</option>
                                {sources.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <Button
                            onClick={() => setIsAddOpen(true)}
                            className="h-9 px-4 text-xs font-semibold gap-1.5 bg-[#0d9466] hover:bg-[#0a7a54] text-white rounded-lg shadow-xs cursor-pointer"
                        >
                            <Plus className="size-3.5" />
                            Add lead
                        </Button>
                    </div>
                </div>

                {/* 4 KPI Cards Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    <div className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <IndianRupee className="size-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground truncate">
                                Pipeline value
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-foreground truncate">
                                {formatINR(totalPipelineValue)}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            <Briefcase className="size-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground truncate">
                                Active deals
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-foreground truncate">
                                {leads.length}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                            <TrendingUp className="size-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground truncate">
                                Win rate
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-foreground truncate">
                                {winRate}%
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-4 flex items-center gap-3 shadow-2xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Clock className="size-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground truncate">
                                Avg. follow-up
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-foreground truncate">
                                {(() => {
                                    const withFollowup = leads.filter((l) => l.followup_date);
                                    if (withFollowup.length === 0) return '—';
                                    const avgDays =
                                        withFollowup.reduce((acc, l) => {
                                            const diff = Math.abs(
                                                (new Date(l.followup_date!).getTime() - Date.now()) /
                                                    (1000 * 60 * 60 * 24)
                                            );
                                            return acc + diff;
                                        }, 0) / withFollowup.length;
                                    return `${avgDays.toFixed(1)} days`;
                                })()}
                            </p>
                        </div>
                    </div>
                </div>

                {isFiltering && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-primary flex items-center gap-1.5">
                                <Sparkles className="size-3.5 text-primary" />
                                Found {filteredLeads.length} {filteredLeads.length === 1 ? 'matching lead' : 'matching leads'}
                            </span>
                            {searchTerm && (
                                <span className="text-muted-foreground">
                                    matching &ldquo;<span className="font-semibold text-foreground">{searchTerm}</span>&rdquo;
                                </span>
                            )}
                            {selectedSource !== 'all' && (
                                <Badge variant="outline" className="text-[10px] h-5 bg-background border-primary/30 text-primary">
                                    Source: {selectedSource}
                                </Badge>
                            )}
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setSearchTerm('');
                                setSelectedSource('all');
                            }}
                            className="h-6 text-[11px] px-2 text-muted-foreground hover:text-foreground hover:bg-background/60"
                        >
                            Clear Filter
                        </Button>
                    </div>
                )}

                {/* Kanban Board Container (Horizontal Scroll) */}
                <div ref={boardRef} className="overflow-x-auto pb-4 pt-1 [scrollbar-width:thin]">
                    <div className="flex items-start gap-3.5 min-w-[1400px]">
                        {displayedStages.map((stage) => {
                            const config = STAGE_CONFIG[stage] || STAGE_CONFIG.New;
                            const stageLeads = sortLeadsByRelevance(filteredLeads.filter((l) => l.stage === stage));
                            const stageSum = stageLeads.reduce((acc, curr) => acc + (curr.deal_value || 0), 0);
                            const isOver = dragOverStage === stage;
                            const hasMatches = isFiltering && stageLeads.length > 0;

                            const topBorderColor: Record<string, string> = {
                                New: 'border-t-blue-500',
                                Contacted: 'border-t-slate-400',
                                Interested: 'border-t-purple-500',
                                Qualified: 'border-t-cyan-500',
                                Proposal: 'border-t-amber-500',
                                Won: 'border-t-emerald-500',
                                Lost: 'border-t-rose-500',
                            };

                            return (
                                <div
                                    key={stage}
                                    onDragOver={(e) => handleDragOver(e, stage)}
                                    onDragLeave={handleDragLeave}
                                    onDrop={(e) => handleDrop(e, stage)}
                                    className={`flex flex-col flex-1 min-w-[270px] max-w-[310px] rounded-xl border border-t-[3px] ${
                                        topBorderColor[stage] || 'border-t-blue-500'
                                    } ${
                                        isOver
                                            ? 'border-primary ring-2 ring-primary/30 bg-primary/5'
                                            : hasMatches
                                            ? 'border-primary/80 ring-2 ring-primary/25 shadow-md bg-muted/20'
                                            : 'border-border/80 bg-muted/20 dark:bg-muted/10'
                                    } transition-all duration-200`}
                                >
                                    {/* Column Header */}
                                    <div className="px-3.5 pt-3 pb-2">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-bold text-foreground">
                                                {stage}
                                            </h3>
                                            <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-full bg-background border border-border/70 text-[11px] font-bold text-foreground">
                                                {stageLeads.length}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">
                                            Value <span className="font-medium text-foreground/80">{formatINR(stageSum)}</span>
                                        </p>
                                    </div>

                                    {/* Column Cards List */}
                                    <div className="p-2.5 flex flex-col gap-2.5 min-h-[160px] max-h-[calc(100vh-280px)] overflow-y-auto">
                                        {stageLeads.length === 0 ? (
                                            <div className="flex items-center justify-center h-24 rounded-lg border border-dashed border-border/80 text-muted-foreground/70 p-4 text-center">
                                                <p className="text-xs font-medium">Drag a lead here</p>
                                            </div>
                                        ) : (
                                            stageLeads.map((lead, lIdx) => {
                                                const initials = lead.contact_name
                                                    .split(' ')
                                                    .map((n) => n[0])
                                                    .join('')
                                                    .toUpperCase()
                                                    .slice(0, 2);

                                                const avatarColors = [
                                                    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
                                                    'bg-blue-500/15 text-blue-700 dark:text-blue-400',
                                                    'bg-indigo-500/15 text-indigo-700 dark:text-indigo-400',
                                                ];

                                                return (
                                                    <div
                                                        key={lead.id}
                                                        draggable
                                                        onDragStart={(e) => handleDragStart(e, lead.id)}
                                                        onClick={() => {
                                                            setEditLead(lead);
                                                            setIsEditOpen(true);
                                                        }}
                                                        className={`group relative rounded-xl border ${
                                                            isFiltering
                                                                ? 'border-primary/60 ring-1 ring-primary/30 bg-card shadow-sm'
                                                                : 'border-border/80 bg-card shadow-2xs'
                                                        } p-3.5 hover:shadow-md hover:border-emerald-500/50 cursor-pointer active:cursor-grabbing transition-all duration-200 select-none`}
                                                    >
                                                        {/* Top Row: Avatar, Name, Phone & Menu */}
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="flex items-center gap-2.5 min-w-0">
                                                                <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${avatarColors[lIdx % avatarColors.length]}`}>
                                                                    {initials || 'U'}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-bold text-foreground group-hover:text-[#0d9466] transition-colors truncate">
                                                                        {lead.contact_name}
                                                                    </p>
                                                                    <p className="text-[11px] text-muted-foreground truncate">
                                                                        {lead.contact_phone}
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div onClick={(e) => e.stopPropagation()}>
                                                                <DropdownMenu>
                                                                    <DropdownMenuTrigger asChild>
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="size-6 text-muted-foreground hover:text-foreground opacity-60 group-hover:opacity-100"
                                                                        >
                                                                            <MoreVertical className="size-3.5" />
                                                                        </Button>
                                                                    </DropdownMenuTrigger>
                                                                    <DropdownMenuContent align="end" className="text-xs w-44">
                                                                        <DropdownMenuItem
                                                                            onClick={() => {
                                                                                setEditLead(lead);
                                                                                setIsEditOpen(true);
                                                                            }}
                                                                        >
                                                                            Edit Deal Value &amp; Schedule
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem asChild>
                                                                            <Link
                                                                                href={`/inbox?phone=${encodeURIComponent(lead.contact_phone)}`}
                                                                                className="flex items-center gap-2"
                                                                            >
                                                                                <MessageSquare className="size-3.5" />
                                                                                Open in Shared Inbox
                                                                            </Link>
                                                                        </DropdownMenuItem>
                                                                        <div className="my-1 border-t border-border" />
                                                                        <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase">
                                                                            Move to Stage:
                                                                        </div>
                                                                        {stages.map((st) => (
                                                                            <DropdownMenuItem
                                                                                key={st}
                                                                                disabled={st === lead.stage}
                                                                                onClick={() => handleQuickMove(lead.id, st)}
                                                                                className="text-xs"
                                                                            >
                                                                                Move to {st}
                                                                            </DropdownMenuItem>
                                                                        ))}
                                                                        <div className="my-1 border-t border-border" />
                                                                        <DropdownMenuItem
                                                                            onClick={() => handleDeleteLead(lead.id)}
                                                                            className="text-rose-600 focus:text-rose-600"
                                                                        >
                                                                            <Trash2 className="size-3.5 mr-1" />
                                                                            Delete Lead
                                                                        </DropdownMenuItem>
                                                                    </DropdownMenuContent>
                                                                </DropdownMenu>
                                                            </div>
                                                        </div>

                                                        {/* Middle Row: Deal Value & Source Pill */}
                                                        <div className="mt-3 flex items-center justify-between gap-2">
                                                            <span className="text-xs font-bold text-foreground">
                                                                {lead.deal_value > 0 ? formatINR(lead.deal_value) : 'Add value'}
                                                            </span>
                                                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-md truncate max-w-[110px]">
                                                                {lead.lead_source || 'WhatsApp'}
                                                            </span>
                                                        </div>

                                                        {/* Bottom Row: Follow-up & Chat Link */}
                                                        <div className="mt-2.5 flex items-center justify-between gap-1 pt-2 border-t border-border/50">
                                                            <div className="flex items-center gap-1 min-w-0">
                                                                {lead.followup_date ? (
                                                                    getFollowupBadge(lead.followup_date)
                                                                ) : (
                                                                    <span className="text-[11px] text-muted-foreground truncate">
                                                                        Follow up: not set
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <Link
                                                                href={`/inbox?phone=${encodeURIComponent(lead.contact_phone)}`}
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="text-[11px] font-semibold text-[#0d9466] hover:underline flex items-center gap-1 shrink-0"
                                                            >
                                                                Chat
                                                                <ArrowRight className="size-2.5" />
                                                            </Link>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Dialog: Add New Lead */}
                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                    <DialogContent className="sm:max-w-[480px]">
                        <DialogHeader>
                            <DialogTitle className="text-base font-bold flex items-center gap-2">
                                <Plus className="size-4 text-primary" />
                                Add New Lead to Pipeline
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Create a prospect record with an expected deal value and follow-up reminder.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleAddLead} className="space-y-3 pt-2">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Contact Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Rajesh Sharma"
                                        value={newLead.name}
                                        onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-foreground">WhatsApp Phone *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="+919825012345"
                                        value={newLead.phone}
                                        onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Pipeline Stage</label>
                                    <select
                                        value={newLead.stage}
                                        onChange={(e) => setNewLead({ ...newLead, stage: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    >
                                        {stages.map((st) => (
                                            <option key={st} value={st}>
                                                {st}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Expected Deal Value (₹)</label>
                                    <input
                                        type="number"
                                        step="500"
                                        placeholder="25000"
                                        value={newLead.deal_value}
                                        onChange={(e) => setNewLead({ ...newLead, deal_value: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Follow-up Schedule</label>
                                    <input
                                        type="datetime-local"
                                        value={newLead.followup_date}
                                        onChange={(e) => setNewLead({ ...newLead, followup_date: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Lead Source</label>
                                    <select
                                        value={newLead.lead_source}
                                        onChange={(e) => setNewLead({ ...newLead, lead_source: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    >
                                        <option value="WhatsApp Inbound">WhatsApp Inbound</option>
                                        <option value="Website Inbound">Website Inbound</option>
                                        <option value="WhatsApp Broadcast">WhatsApp Broadcast</option>
                                        <option value="Catalog Inbound">Catalog Inbound</option>
                                        <option value="Referral">Referral</option>
                                        <option value="Google Ad Campaign">Google Ad Campaign</option>
                                        <option value="Cold Outreach">Cold Outreach</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-foreground">City</label>
                                    <input
                                        type="text"
                                        placeholder="Ahmedabad / Surat"
                                        value={newLead.city}
                                        onChange={(e) => setNewLead({ ...newLead, city: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Email (Optional)</label>
                                    <input
                                        type="email"
                                        placeholder="client@example.com"
                                        value={newLead.email}
                                        onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>
                            </div>

                            <DialogFooter className="pt-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setIsAddOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" size="sm" className="gap-1.5">
                                    <CheckCircle2 className="size-3.5" />
                                    Save Lead to Pipeline
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Edit Deal Value & Follow-up */}
                <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                    <DialogContent className="sm:max-w-[420px]">
                        <DialogHeader>
                            <DialogTitle className="text-base font-bold flex items-center gap-2">
                                <IndianRupee className="size-4 text-emerald-600" />
                                Edit Deal &amp; Schedule
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Update stage, expected deal revenue (₹), or next follow-up date for{' '}
                                <strong className="text-foreground">{editLead?.contact_name}</strong>.
                            </DialogDescription>
                        </DialogHeader>

                        {editLead && (
                            <form onSubmit={handleSaveEdit} className="space-y-3 pt-2">
                                <div>
                                    <label className="text-xs font-semibold text-foreground">Current Stage</label>
                                    <select
                                        value={editLead.stage}
                                        onChange={(e) => setEditLead({ ...editLead, stage: e.target.value })}
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    >
                                        {stages.map((st) => (
                                            <option key={st} value={st}>
                                                {st}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-foreground">Expected Deal Value (₹)</label>
                                    <input
                                        type="number"
                                        step="500"
                                        value={editLead.deal_value}
                                        onChange={(e) =>
                                            setEditLead({ ...editLead, deal_value: parseFloat(e.target.value) || 0 })
                                        }
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-foreground">Follow-up Date &amp; Time</label>
                                    <input
                                        type="datetime-local"
                                        value={editLead.followup_date || ''}
                                        onChange={(e) =>
                                            setEditLead({ ...editLead, followup_date: e.target.value })
                                        }
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-foreground">Lead Source</label>
                                    <select
                                        value={editLead.lead_source || 'WhatsApp Inbound'}
                                        onChange={(e) =>
                                            setEditLead({ ...editLead, lead_source: e.target.value })
                                        }
                                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                                    >
                                        {sources.map((src) => (
                                            <option key={src} value={src}>
                                                {src}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <DialogFooter className="pt-3 flex flex-row items-center justify-between gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="gap-1.5 text-xs text-primary"
                                    >
                                        <Link href={`/inbox?phone=${encodeURIComponent(editLead.contact_phone)}`}>
                                            <MessageSquare className="size-3.5" />
                                            Open WhatsApp Chat
                                        </Link>
                                    </Button>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setIsEditOpen(false)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" size="sm" className="gap-1.5 bg-[#47b672] hover:bg-[#3ba060] text-white">
                                            Update Deal
                                        </Button>
                                    </div>
                                </DialogFooter>
                            </form>
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}
