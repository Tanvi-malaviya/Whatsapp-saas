import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Info,
    Search,
    ShieldAlert,
    Trash2,
    Wrench,
    X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';

interface ErrorLogItem {
    id: number;
    severity: 'High' | 'Normal' | 'Small';
    status_code: number | null;
    error_type: string;
    message: string;
    exception_class: string | null;
    file: string | null;
    url: string | null;
    method: string | null;
    fix_action: string | null;
    fix_label: string | null;
    is_resolved: boolean;
    occurrences: number;
    last_seen_at: string | null;
}

interface PaginatedLogs {
    data: ErrorLogItem[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface Props {
    logs: PaginatedLogs;
    counts: {
        unresolved: number;
        high: number;
        normal: number;
        small: number;
        resolved: number;
    };
    filters: {
        severity: string;
        status: string;
        search: string;
    };
}

function SeverityBadge({ severity }: { severity: 'High' | 'Normal' | 'Small' }) {
    if (severity === 'High') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                <ShieldAlert className="size-3" />
                High
            </span>
        );
    }
    if (severity === 'Normal') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-3" />
                Normal
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-400">
            <Info className="size-3" />
            Small
        </span>
    );
}

export default function AdminLogsPage({ logs, counts, filters }: Props) {
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [busyId, setBusyId] = useState<number | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const applyFilter = (next: { severity?: string; status?: string; search?: string }) => {
        const params: Record<string, string> = {
            severity: next.severity ?? filters.severity,
            status: next.status ?? filters.status,
        };
        const s = (next.search ?? searchInput).trim();
        if (s !== '') params.search = s;
        router.get('/admin/logs', params, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleFix = async (log: ErrorLogItem) => {
        setBusyId(log.id);
        setNotice(null);
        try {
            const res = await api(`/admin/logs/${log.id}/fix`, 'POST');
            setNotice(res.message || 'Fix applied and error marked resolved.');
            router.reload({ only: ['logs', 'counts'] });
        } catch (err) {
            setNotice((err as Error).message);
        } finally {
            setBusyId(null);
        }
    };

    const handleResolve = async (id: number) => {
        setBusyId(id);
        try {
            await api(`/admin/logs/${id}/resolve`, 'POST');
            router.reload({ only: ['logs', 'counts'] });
        } finally {
            setBusyId(null);
        }
    };

    const handleClearResolved = async () => {
        if (!confirm('Delete all resolved error logs?')) return;
        await api('/admin/logs/clear-resolved', 'DELETE');
        router.reload({ only: ['logs', 'counts'] });
    };

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
            <Head title="Logs & Errors - Admin Panel" />

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
                        <ShieldAlert className="size-6 text-rose-500" />
                        Logs &amp; Errors
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                        Automatic capture of HTTP 500, 400, 404, 422, and runtime exceptions with severity tags and one-click fixes.
                    </p>
                </div>

                {counts.resolved > 0 && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleClearResolved}
                        className="h-8 text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0"
                    >
                        <Trash2 className="size-3.5" />
                        Clear Resolved ({counts.resolved})
                    </Button>
                )}
            </div>

            {notice && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 shrink-0" />
                        {notice}
                    </span>
                    <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
                        Dismiss
                    </button>
                </div>
            )}

            {/* Severity Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="shadow-none border-rose-500/30 bg-rose-500/5">
                    <CardContent className="p-4">
                        <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">High (Critical)</div>
                        <div className="text-2xl font-bold mt-1">{counts.high}</div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">500s &amp; server exceptions</p>
                    </CardContent>
                </Card>
                <Card className="shadow-none border-amber-500/30 bg-amber-500/5">
                    <CardContent className="p-4">
                        <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">Normal</div>
                        <div className="text-2xl font-bold mt-1">{counts.normal}</div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">400 / 403 / 404 / 422 errors</p>
                    </CardContent>
                </Card>
                <Card className="shadow-none border-sky-500/30 bg-sky-500/5">
                    <CardContent className="p-4">
                        <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">Small</div>
                        <div className="text-2xl font-bold mt-1">{counts.small}</div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Minor 4xx / expired sessions</p>
                    </CardContent>
                </Card>
                <Card className="shadow-none">
                    <CardContent className="p-4">
                        <div className="text-xs font-semibold text-muted-foreground">Unresolved Total</div>
                        <div className="text-2xl font-bold mt-1">{counts.unresolved}</div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{counts.resolved} resolved</p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters & Table */}
            <Card className="shadow-none">
                <CardHeader className="pb-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {(['all', 'High', 'Normal', 'Small'] as const).map((sev) => (
                                <button
                                    key={sev}
                                    type="button"
                                    onClick={() => applyFilter({ severity: sev })}
                                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                                        filters.severity === sev
                                            ? 'bg-primary text-primary-foreground border-primary'
                                            : 'bg-background text-muted-foreground border-border hover:text-foreground'
                                    }`}
                                >
                                    {sev === 'all' ? 'All Severities' : sev}
                                </button>
                            ))}

                            <span className="mx-1 text-border">|</span>

                            {(['unresolved', 'resolved', 'all'] as const).map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => applyFilter({ status: st })}
                                    className={`px-2.5 py-1 rounded-full text-xs font-medium border capitalize transition-colors cursor-pointer ${
                                        filters.status === st
                                            ? 'bg-secondary text-foreground border-border font-semibold'
                                            : 'bg-background text-muted-foreground border-border hover:text-foreground'
                                    }`}
                                >
                                    {st}
                                </button>
                            ))}
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter({ search: searchInput });
                            }}
                            className="flex items-center gap-2 w-full sm:w-auto"
                        >
                            <div className="relative flex-1 sm:w-64">
                                <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    placeholder="Search error, code, URL..."
                                    className="h-8 pl-8 pr-7 text-xs"
                                />
                                {searchInput && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchInput('');
                                            applyFilter({ search: '' });
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>
                            <Button type="submit" size="sm" variant="secondary" className="h-8 text-xs">
                                Search
                            </Button>
                        </form>
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    <div className="overflow-x-auto border-t border-border">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    <th className="py-2.5 px-4">Severity</th>
                                    <th className="py-2.5 px-4">Error &amp; Source</th>
                                    <th className="py-2.5 px-4">Count / Last Seen</th>
                                    <th className="py-2.5 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70 text-xs">
                                {logs.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-12 text-center text-muted-foreground">
                                            <CheckCircle2 className="size-7 text-emerald-500 mx-auto mb-2" />
                                            No errors match your current filter.
                                        </td>
                                    </tr>
                                ) : (
                                    logs.data.map((log) => (
                                        <tr key={log.id} className="hover:bg-muted/30 transition-colors align-top">
                                            <td className="py-3 px-4 whitespace-nowrap space-y-1">
                                                <div>
                                                    <SeverityBadge severity={log.severity} />
                                                </div>
                                                {log.status_code && (
                                                    <Badge variant="outline" className="font-mono text-[10px]">
                                                        HTTP {log.status_code}
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 max-w-xl space-y-1">
                                                <div className="font-semibold text-foreground">{log.error_type}</div>
                                                <p className="text-xs text-foreground/90 break-words">{log.message}</p>
                                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground font-mono">
                                                    {log.method && log.url && (
                                                        <span className="truncate max-w-md">
                                                            {log.method} {log.url}
                                                        </span>
                                                    )}
                                                    {log.file && <span>· {log.file}</span>}
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 whitespace-nowrap text-[11px] text-muted-foreground">
                                                <div className="font-semibold text-foreground">{log.occurrences}x</div>
                                                <div>{log.last_seen_at ?? '—'}</div>
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {!log.is_resolved && log.fix_action && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={busyId === log.id}
                                                            onClick={() => handleFix(log)}
                                                            className="h-7 text-[11px] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                                        >
                                                            <Wrench className="size-3" />
                                                            {log.fix_label || 'Auto-Fix'}
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={busyId === log.id}
                                                        onClick={() => handleResolve(log.id)}
                                                        className="h-7 text-[11px]"
                                                    >
                                                        {log.is_resolved ? 'Reopen' : 'Mark Resolved'}
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {logs.last_page > 1 && (
                        <div className="flex items-center justify-between px-4 py-3 border-t border-border text-xs text-muted-foreground">
                            <span>
                                Showing {logs.from ?? 0}–{logs.to ?? 0} of {logs.total}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={!logs.prev_page_url}
                                    onClick={() => logs.prev_page_url && router.get(logs.prev_page_url, {}, { preserveState: true })}
                                    className="h-7 text-xs"
                                >
                                    Previous
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={!logs.next_page_url}
                                    onClick={() => logs.next_page_url && router.get(logs.next_page_url, {}, { preserveState: true })}
                                    className="h-7 text-xs"
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
