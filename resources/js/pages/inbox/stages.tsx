import { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Kanban,
    Plus,
    DollarSign,
    Phone,
    MessageSquare,
    ChevronRight,
    ArrowRight,
    Clock,
    User,
    Tag,
    MoreVertical,
    CheckCircle2,
    TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type LeadCard = {
    id: string;
    contactName: string;
    phone: string;
    dealValue: number;
    interest: string;
    interestTopic?: string | null;
    interestTrigger?: string | null;
    interestDetectedAt?: string | null;
    stage: 'New' | 'Interested' | 'Qualified' | 'Proposal' | 'Won' | 'Lost';
    daysInStage: number;
    lastActive: string;
    lastMessage?: string;
    status?: string;
};

const STAGES: { id: LeadCard['stage']; label: string; color: string }[] = [
    { id: 'New', label: '🎯 New Lead', color: 'border-sky-500/40 bg-sky-500/5' },
    { id: 'Interested', label: '🔥 Interested', color: 'border-orange-500/40 bg-orange-500/5' },
    { id: 'Qualified', label: '⚡ Qualified', color: 'border-indigo-500/40 bg-indigo-500/5' },
    { id: 'Proposal', label: '📑 Proposal Sent', color: 'border-amber-500/40 bg-amber-500/5' },
    { id: 'Won', label: '🏆 Deal Won', color: 'border-emerald-500/40 bg-emerald-500/5' },
    { id: 'Lost', label: '❌ Deal Lost', color: 'border-rose-500/40 bg-rose-500/5' },
];

interface ChatStagesProps {
    initialLeads?: LeadCard[];
}

export default function ChatStages({ initialLeads = [] }: ChatStagesProps) {
    const dummyLeads: LeadCard[] = [
        {
            id: 'demo-stage-1',
            contactName: 'Valued Customer',
            phone: '+91 95586 82211',
            dealValue: 215000,
            interest: 'Prospect',
            stage: 'New',
            daysInStage: 1,
            lastActive: '2h ago',
            lastMessage: 'Hi! Welcome to Round Dot Media — how can we help you today?',
            status: 'open',
        },
        {
            id: 'demo-stage-2',
            contactName: '+91 77779 47881',
            phone: '+91 77779 47881',
            dealValue: 45000,
            interest: 'Prospect',
            stage: 'New',
            daysInStage: 1,
            lastActive: '18h ago',
            lastMessage: 'Ahmedabad → Rajkot, 2 days, 15 passengers, Urbania preferred.',
            status: 'open',
        },
        {
            id: 'demo-stage-3',
            contactName: 'RoundDot Media Lead',
            phone: '+91 70162 81516',
            dealValue: 25000,
            interest: 'Trial',
            stage: 'Qualified',
            daysInStage: 2,
            lastActive: '5h ago',
            lastMessage: 'Interested in the first month trial package.',
            status: 'open',
        },
    ];
    const [leads, setLeads] = useState<LeadCard[]>(initialLeads || []);

    const moveStage = async (leadId: string, direction: 'next' | 'prev') => {
        const lead = leads.find((l) => l.id === leadId);
        if (!lead) return;

        const currentIndex = STAGES.findIndex((s) => s.id === lead.stage);
        const targetIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
        if (targetIndex < 0 || targetIndex >= STAGES.length) return;

        const targetStage = STAGES[targetIndex].id;

        // Optimistic UI update
        setLeads((prev) =>
            prev.map((l) => (l.id === leadId ? { ...l, stage: targetStage, daysInStage: 0 } : l))
        );

        // Persist to backend database
        try {
            await fetch('/chat/stages/update-stage', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN':
                        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
                body: JSON.stringify({
                    conversation_id: leadId,
                    stage: targetStage,
                }),
            });
        } catch (e) {
            console.error('Error updating stage:', e);
        }
    };

    const { url } = usePage();
    const searchQuery = new URLSearchParams(url.split('?')[1] || '').get('search')?.toLowerCase().trim() || '';
    const filteredLeads = searchQuery
        ? leads.filter(
              (l) =>
                  l.contactName.toLowerCase().includes(searchQuery) ||
                  l.phone.toLowerCase().includes(searchQuery) ||
                  (l.lastMessage && l.lastMessage.toLowerCase().includes(searchQuery)) ||
                  (l.interest && l.interest.toLowerCase().includes(searchQuery))
          )
        : leads;

    const activeLeadsCount = filteredLeads.filter((l) => l.stage !== 'Won' && l.stage !== 'Lost').length;
    const wonCount = filteredLeads.filter((l) => l.stage === 'Won').length;

    return (
        <>
            <Head title="Chat Stages Pipeline - WhatsApp Buddy (WAB)" />

            <div className="flex-1 flex flex-col gap-5 p-4 sm:p-6 min-w-0">
                {/* Compact Action Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border/60 pb-3.5">
                    <div className="space-y-1">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Chat stages</h1>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Move each WhatsApp chat from first message to paid customer. Drag a card to the next stage.
                        </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <div className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs text-right shadow-2xs">
                            <span className="text-muted-foreground text-[10px] block font-medium">Active Leads</span>
                            <span className="font-bold text-foreground text-sm">{activeLeadsCount} Leads</span>
                        </div>

                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-right shadow-2xs">
                            <span className="text-emerald-600 dark:text-emerald-400 text-[10px] block font-medium">Won Conversions</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">{wonCount} Won</span>
                        </div>
                    </div>
                </div>

                {/* Kanban Pipeline Board (Horizontal Scrollable) */}
                <div className="flex gap-4 overflow-x-auto pb-4 items-start">
                    {STAGES.map((col) => {
                        const colLeads = filteredLeads.filter((l) => l.stage === col.id);

                        return (
                            <div
                                key={col.id}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={async (e) => {
                                    e.preventDefault();
                                    const leadId = e.dataTransfer.getData('text/plain');
                                    if (!leadId) return;
                                    setLeads((prev) =>
                                        prev.map((l) => (l.id === leadId ? { ...l, stage: col.id, daysInStage: 0 } : l))
                                    );
                                    try {
                                        await fetch('/chat/stages/update-stage', {
                                            method: 'POST',
                                            headers: {
                                                'Content-Type': 'application/json',
                                                'X-CSRF-TOKEN':
                                                    (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                                            },
                                            body: JSON.stringify({
                                                conversation_id: leadId,
                                                stage: col.id,
                                            }),
                                        });
                                    } catch (err) {
                                        console.error('Error updating stage:', err);
                                    }
                                }}
                                className="w-72 shrink-0 rounded-xl border border-border bg-card shadow-2xs flex flex-col max-h-[calc(100vh-210px)]"
                            >
                                {/* Column Header */}
                                <div className="px-3.5 pt-3 pb-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className={`size-2 rounded-full shrink-0 ${
                                                col.id === 'New' ? 'bg-sky-500' :
                                                col.id === 'Interested' ? 'bg-orange-500' :
                                                col.id === 'Qualified' ? 'bg-indigo-500' :
                                                col.id === 'Proposal' ? 'bg-amber-500' :
                                                col.id === 'Lost' ? 'bg-rose-500' :
                                                'bg-emerald-500'
                                            }`} />
                                            <h3 className="font-bold text-xs text-foreground truncate">
                                                {col.label}
                                            </h3>
                                        </div>
                                        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-background border border-border/70 text-[11px] font-bold text-foreground">
                                            {colLeads.length}
                                        </span>
                                    </div>
                                </div>

                                {/* Cards List */}
                                <div className="p-2 space-y-2 overflow-y-auto flex-1">
                                    {colLeads.map((lead) => (
                                        <div
                                            key={lead.id}
                                            draggable
                                            onDragStart={(e) => {
                                                e.dataTransfer.setData('text/plain', lead.id);
                                            }}
                                            className="rounded-xl border border-border/80 bg-background p-3.5 shadow-2xs hover:border-emerald-500/50 transition-all space-y-2.5 cursor-grab active:cursor-grabbing"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <h4 className="font-bold text-sm text-foreground truncate">
                                                        {lead.contactName}
                                                    </h4>
                                                    <span className="text-[11px] text-muted-foreground block">
                                                        {lead.phone}
                                                    </span>
                                                </div>
                                                <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                                                    {lead.interest || 'Prospect'}
                                                </span>
                                            </div>

                                            {lead.interestTopic && (
                                                <div className="rounded-lg border border-orange-500/25 bg-orange-500/10 p-2 space-y-1">
                                                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-orange-700 dark:text-orange-400">
                                                        <span>Interested in: {lead.interestTopic}</span>
                                                    </div>
                                                    {lead.interestTrigger && (
                                                        <p className="text-[11px] text-foreground/90 italic line-clamp-2">
                                                            &ldquo;{lead.interestTrigger}&rdquo;
                                                        </p>
                                                    )}
                                                    {lead.interestDetectedAt && (
                                                        <span className="block text-[9px] text-muted-foreground">
                                                            Detected {lead.interestDetectedAt}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {lead.lastMessage && (
                                                <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                                                    {lead.lastMessage}
                                                </p>
                                            )}

                                            <div className="flex items-center justify-between pt-1 text-[11px]">
                                                <span className="text-muted-foreground">
                                                    In stage {lead.daysInStage} {lead.daysInStage === 1 ? 'day' : 'days'} · {lead.lastActive}
                                                </span>
                                                <Link
                                                    href={`/inbox?conversation_id=${encodeURIComponent(lead.id)}`}
                                                    className="font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 shrink-0"
                                                >
                                                    Open chat →
                                                </Link>
                                            </div>
                                        </div>
                                    ))}

                                    {colLeads.length === 0 && (
                                        <div className="rounded-lg border border-dashed border-border/80 py-6 text-center text-xs text-muted-foreground">
                                            Drop a chat here
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </>
    );
}
