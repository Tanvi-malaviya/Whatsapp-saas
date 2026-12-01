import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    MessageCircle,
    Plus,
    Tag,
    Trash2,
    Pencil,
    CheckCircle2,
    Sparkles,
    Shield,
    Users,
    Instagram,
    AlertCircle,
    Check,
    MessageSquare,
    Send,
    Bot,
    UserCheck,
    HelpCircle,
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

type AccountOption = {
    id: string;
    username: string;
    name: string | null;
    status: string;
};

type Automation = {
    id: string;
    name: string;
    trigger_type: 'comment_to_dm' | 'dm_keyword' | 'all_comments';
    keywords: string[];
    match_type: 'contains' | 'exact';
    post_id: string | null;
    public_reply_text: string | null;
    private_reply_text: string;
    quick_replies: string[];
    ai_fallback_enabled: boolean;
    human_handoff_enabled: boolean;
    is_active: boolean;
    account: { id: string; username: string } | null;
    created_at: string;
};

type Props = {
    automations: Automation[];
    accounts: AccountOption[];
};

export default function InstagramAutomations({
    automations = [],
    accounts = [],
}: Props) {
    const [activeTab, setActiveTab] = useState<'comment_to_dm' | 'dm_keyword'>('comment_to_dm');

    // Create / Edit modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<Automation | null>(null);

    // Form fields
    const [name, setName] = useState('');
    const [triggerType, setTriggerType] = useState<'comment_to_dm' | 'dm_keyword'>('comment_to_dm');
    const [accountId, setAccountId] = useState('');
    const [keywordsText, setKeywordsText] = useState('price, cost, link, details');
    const [matchType, setMatchType] = useState<'contains' | 'exact'>('contains');
    const [postId, setPostId] = useState('');
    const [publicReplyText, setPublicReplyText] = useState('Check your DMs! 📩 Sent you the full details.');
    const [privateReplyText, setPrivateReplyText] = useState('Hello! Thanks for your interest. Here are the full details and link you requested:');
    const [quickRepliesText, setQuickRepliesText] = useState('View Products, Pricing, Talk to Human');
    const [aiFallback, setAiFallback] = useState(false);
    const [humanHandoff, setHumanHandoff] = useState(true);
    const [saving, setSaving] = useState(false);

    // Delete state
    const [deletingItem, setDeletingItem] = useState<Automation | null>(null);
    const [deleting, setDeleting] = useState(false);

    const openCreateModal = (type: 'comment_to_dm' | 'dm_keyword') => {
        setEditingItem(null);
        setTriggerType(type);
        setName(type === 'comment_to_dm' ? 'Auto Comment to DM Rule' : 'DM Keyword Rule');
        setAccountId(accounts.length > 0 ? accounts[0].id : '');
        setKeywordsText(type === 'comment_to_dm' ? 'price, link, details, info' : 'pricing, demo, catalog');
        setMatchType('contains');
        setPostId('');
        setPublicReplyText(type === 'comment_to_dm' ? 'Check your DMs! 📩 Sent you the full details.' : '');
        setPrivateReplyText('Hello! Thanks for reaching out. Here is the information you requested:');
        setQuickRepliesText('View Products, Book Demo, Talk to Human');
        setAiFallback(false);
        setHumanHandoff(true);
        setIsModalOpen(true);
    };

    const openEditModal = (item: Automation) => {
        setEditingItem(item);
        setTriggerType(item.trigger_type === 'comment_to_dm' ? 'comment_to_dm' : 'dm_keyword');
        setName(item.name);
        setAccountId(item.account?.id || '');
        setKeywordsText((item.keywords || []).join(', '));
        setMatchType(item.match_type);
        setPostId(item.post_id || '');
        setPublicReplyText(item.public_reply_text || '');
        setPrivateReplyText(item.private_reply_text);
        setQuickRepliesText((item.quick_replies || []).join(', '));
        setAiFallback(item.ai_fallback_enabled);
        setHumanHandoff(item.human_handoff_enabled);
        setIsModalOpen(true);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        const keywords = keywordsText
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean);

        const quickReplies = quickRepliesText
            .split(',')
            .map((q) => q.trim())
            .filter(Boolean);

        router.post(
            '/instagram/automations',
            {
                id: editingItem ? editingItem.id : undefined,
                ig_account_id: accountId || null,
                name: name.trim(),
                trigger_type: triggerType,
                keywords,
                match_type: matchType,
                post_id: postId.trim() || null,
                public_reply_text: triggerType === 'comment_to_dm' ? publicReplyText.trim() : null,
                private_reply_text: privateReplyText.trim(),
                quick_replies: quickReplies,
                ai_fallback_enabled: aiFallback,
                human_handoff_enabled: humanHandoff,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSaving(false);
                    setIsModalOpen(false);
                },
                onError: () => {
                    setSaving(false);
                },
            }
        );
    };

    const handleToggle = (id: string) => {
        router.post(`/instagram/automations/${id}/toggle`, {}, { preserveScroll: true });
    };

    const handleConfirmDelete = () => {
        if (!deletingItem) return;
        setDeleting(true);
        router.delete(`/instagram/automations/${deletingItem.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeleting(false);
                setDeletingItem(null);
            },
            onError: () => {
                setDeleting(false);
            },
        });
    };

    const filteredList = automations.filter((a) => {
        if (activeTab === 'comment_to_dm') {
            return a.trigger_type === 'comment_to_dm' || a.trigger_type === 'all_comments';
        }
        return a.trigger_type === 'dm_keyword';
    });

    return (
        <>
            <Head title="Instagram Automations & Comment-to-DM" />

            <div className="flex flex-1 flex-col gap-5 p-4 sm:p-6 max-w-7xl mx-auto w-full">
                {/* Header Banner */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <div className="size-8 rounded-lg bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] flex items-center justify-center text-white shadow-xs">
                                <Bot className="size-4.5" />
                            </div>
                            <h1 className="text-xl font-bold tracking-tight text-foreground">
                                Instagram Automations
                            </h1>
                            <Badge variant="outline" className="text-[10px] uppercase font-semibold text-pink-600 border-pink-500/30 bg-pink-500/5">
                                Reply Bot Engine
                            </Badge>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Automatically send private DMs when users comment keywords on Posts/Reels, reply to direct messages, and handoff to human agents.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            size="sm"
                            onClick={() => openCreateModal(activeTab)}
                            className="bg-gradient-to-r from-[#e1306c] to-[#c13584] hover:opacity-95 text-white gap-1.5 h-9 text-xs shadow-xs font-semibold"
                        >
                            <Plus className="size-3.5" />
                            {activeTab === 'comment_to_dm' ? 'Add Comment-to-DM' : 'Add DM Keyword Rule'}
                        </Button>
                    </div>
                </div>

                {/* Human Handoff Notification Card (Section 5 & 6) */}
                <Card className="border-indigo-500/20 bg-gradient-to-r from-indigo-500/5 via-purple-500/5 to-transparent">
                    <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3">
                            <div className="size-8 rounded-full bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                                <UserCheck className="size-4" />
                            </div>
                            <div className="space-y-0.5">
                                <p className="font-semibold text-foreground flex items-center gap-2">
                                    <span>Mandatory Human Escalation Handoff Enabled</span>
                                    <Badge className="text-[9px] h-4 bg-emerald-600 text-white">Active</Badge>
                                </p>
                                <p className="text-muted-foreground text-[11px]">
                                    Complies with Meta policy: If a user asks for a human ("support", "agent", "person") or staff replies from the team inbox, the bot pauses instantly.
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Tabs Switcher */}
                <div className="flex border-b border-border/80">
                    <button
                        type="button"
                        onClick={() => setActiveTab('comment_to_dm')}
                        className={`flex items-center gap-2 pb-2.5 pt-1 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                            activeTab === 'comment_to_dm'
                                ? 'border-[#e1306c] text-[#e1306c]'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        <MessageSquare className="size-3.5" />
                        <span>Comment-to-DM Rules</span>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            {automations.filter((a) => a.trigger_type === 'comment_to_dm' || a.trigger_type === 'all_comments').length}
                        </Badge>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('dm_keyword')}
                        className={`flex items-center gap-2 pb-2.5 pt-1 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                            activeTab === 'dm_keyword'
                                ? 'border-[#e1306c] text-[#e1306c]'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        <Send className="size-3.5" />
                        <span>DM Keyword Auto-Replies</span>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            {automations.filter((a) => a.trigger_type === 'dm_keyword').length}
                        </Badge>
                    </button>
                </div>

                {/* Automations Cards List */}
                <div className="space-y-3">
                    {filteredList.length === 0 ? (
                        <Card className="border-border">
                            <CardContent className="flex flex-col items-center justify-center p-12 text-center">
                                <div className="size-14 rounded-full bg-pink-500/10 flex items-center justify-center text-pink-600 mb-3">
                                    <Sparkles className="size-7" />
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    {activeTab === 'comment_to_dm' ? 'No Comment-to-DM Rules Configured' : 'No DM Keyword Rules Configured'}
                                </h3>
                                <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1 mb-4 leading-relaxed">
                                    {activeTab === 'comment_to_dm'
                                        ? 'Set up an automation to automatically DM users when they comment keywords like "PRICE" or "LINK" on your Instagram posts.'
                                        : 'Set up an automation to reply instantly with buttons and price lists when a customer messages a keyword in DM.'}
                                </p>
                                <Button
                                    onClick={() => openCreateModal(activeTab)}
                                    className="bg-gradient-to-r from-[#e1306c] to-[#c13584] hover:opacity-95 text-white text-xs font-semibold gap-1.5 h-9 px-4 shadow-xs"
                                >
                                    <Plus className="size-4" />
                                    Create {activeTab === 'comment_to_dm' ? 'Comment-to-DM Rule' : 'DM Keyword Rule'}
                                </Button>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredList.map((item) => (
                                <Card key={item.id} className="border-border overflow-hidden hover:shadow-xs transition-shadow">
                                    <CardHeader className="p-4 pb-2.5 flex flex-row items-start justify-between space-y-0">
                                        <div className="min-w-0 pr-2">
                                            <CardTitle className="text-sm font-bold truncate flex items-center gap-1.5">
                                                <span>{item.name}</span>
                                            </CardTitle>
                                            <CardDescription className="text-[11px] truncate mt-0.5">
                                                {item.account ? `@${item.account.username}` : 'All Connected Accounts'}
                                            </CardDescription>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleToggle(item.id)}
                                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                                                item.is_active
                                                    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/20'
                                                    : 'bg-muted text-muted-foreground border-border hover:bg-muted/80'
                                            }`}
                                        >
                                            {item.is_active ? 'Active' : 'Disabled'}
                                        </button>
                                    </CardHeader>

                                    <CardContent className="p-4 pt-1 space-y-2.5 text-xs">
                                        {/* Keywords list */}
                                        <div className="space-y-1">
                                            <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                                                Trigger Keywords ({item.match_type}):
                                            </span>
                                            <div className="flex flex-wrap gap-1">
                                                {item.keywords && item.keywords.length > 0 ? (
                                                    item.keywords.map((kw, i) => (
                                                        <Badge key={i} variant="secondary" className="text-[10px] font-mono px-1.5 py-0">
                                                            {kw}
                                                        </Badge>
                                                    ))
                                                ) : (
                                                    <span className="text-muted-foreground text-[11px]">All comments</span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Public Reply (for comment-to-dm) */}
                                        {item.public_reply_text && (
                                            <div className="rounded-md bg-muted/40 p-2 text-[11px]">
                                                <span className="text-muted-foreground font-semibold block text-[10px] mb-0.5">
                                                    Public Comment Reply:
                                                </span>
                                                <p className="text-foreground italic font-sans leading-relaxed">
                                                    "{item.public_reply_text}"
                                                </p>
                                            </div>
                                        )}

                                        {/* Private DM message */}
                                        <div className="rounded-md bg-pink-500/5 border border-pink-500/15 p-2 text-[11px]">
                                            <span className="text-pink-600 dark:text-pink-400 font-semibold block text-[10px] mb-0.5">
                                                Private Direct Message (DM):
                                            </span>
                                            <p className="text-foreground line-clamp-3 leading-relaxed">
                                                {item.private_reply_text}
                                            </p>
                                        </div>

                                        {/* Quick Replies Buttons */}
                                        {item.quick_replies && item.quick_replies.length > 0 && (
                                            <div className="flex flex-wrap gap-1 pt-0.5">
                                                {item.quick_replies.map((btn, i) => (
                                                    <span key={i} className="text-[9px] rounded border border-border bg-background px-1.5 py-0.5 text-muted-foreground">
                                                        [{btn}]
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {/* Actions */}
                                        <div className="flex items-center justify-end gap-1 pt-2 border-t border-border/60">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                                onClick={() => openEditModal(item)}
                                                title="Edit rule"
                                            >
                                                <Pencil className="size-3.5 text-indigo-600" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                                onClick={() => setDeletingItem(item)}
                                                title="Delete rule"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Create / Edit Automation Dialog */}
            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold flex items-center gap-2">
                            <Bot className="size-4.5 text-pink-600" />
                            {editingItem ? 'Edit Automation Rule' : 'New Automation Rule'}
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            {triggerType === 'comment_to_dm'
                                ? 'Send an instant private DM + public reply when users comment keywords on your posts or reels.'
                                : 'Send an automated direct reply when a user messages keywords in Instagram DMs.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSave} className="space-y-3.5 py-2 text-xs">
                        <div className="space-y-1">
                            <Label className="text-xs">Automation Name</Label>
                            <Input
                                required
                                placeholder="e.g. Price Query Auto-Reply"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="h-8 text-xs"
                            />
                        </div>

                        {accounts.length > 1 && (
                            <div className="space-y-1">
                                <Label className="text-xs">Instagram Account</Label>
                                <select
                                    value={accountId}
                                    onChange={(e) => setAccountId(e.target.value)}
                                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs focus:outline-none"
                                >
                                    <option value="">All Accounts</option>
                                    {accounts.map((acc) => (
                                        <option key={acc.id} value={acc.id}>
                                            @{acc.username}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label className="text-xs">Keywords (comma-separated)</Label>
                                <Input
                                    required
                                    placeholder="price, cost, link, details"
                                    value={keywordsText}
                                    onChange={(e) => setKeywordsText(e.target.value)}
                                    className="h-8 text-xs font-mono"
                                />
                                <p className="text-[10px] text-muted-foreground">Match words in comment or message</p>
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs">Match Rule</Label>
                                <select
                                    value={matchType}
                                    onChange={(e) => setMatchType(e.target.value as any)}
                                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs focus:outline-none"
                                >
                                    <option value="contains">Contains (e.g. "what is the price")</option>
                                    <option value="exact">Exact (only the single word)</option>
                                </select>
                            </div>
                        </div>

                        {triggerType === 'comment_to_dm' && (
                            <div className="space-y-1">
                                <Label className="text-xs">Public Comment Reply (Optional)</Label>
                                <Input
                                    placeholder="e.g. Check your DMs! 📩 Sent you the details."
                                    value={publicReplyText}
                                    onChange={(e) => setPublicReplyText(e.target.value)}
                                    className="h-8 text-xs"
                                />
                                <p className="text-[10px] text-muted-foreground">
                                    Posted publicly under the user's comment to boost post engagement.
                                </p>
                            </div>
                        )}

                        <div className="space-y-1">
                            <Label className="text-xs">Private Direct Message (DM Text)</Label>
                            <textarea
                                required
                                rows={3}
                                placeholder="Enter the private message to send to the user..."
                                value={privateReplyText}
                                onChange={(e) => setPrivateReplyText(e.target.value)}
                                className="w-full rounded-md border border-input bg-background p-2 text-xs focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label className="text-xs">Quick Reply Buttons (Optional, comma-separated)</Label>
                            <Input
                                placeholder="e.g. Pricing, Book Demo, Talk to Human"
                                value={quickRepliesText}
                                onChange={(e) => setQuickRepliesText(e.target.value)}
                                className="h-8 text-xs"
                            />
                            <p className="text-[10px] text-muted-foreground">
                                Tappable quick-reply bubbles shown below the message (up to 3).
                            </p>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsModalOpen(false)}
                                className="h-8 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={saving}
                                className="h-8 text-xs bg-pink-600 hover:bg-pink-700 text-white font-semibold"
                            >
                                {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Automation'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={Boolean(deletingItem)} onOpenChange={(open) => !open && setDeletingItem(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                            <Trash2 className="size-4.5" />
                            Delete Automation Rule?
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Are you sure you want to delete <strong>{deletingItem?.name}</strong>? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="pt-2 gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeletingItem(null)}
                            className="h-8 text-xs"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            disabled={deleting}
                            onClick={handleConfirmDelete}
                            className="h-8 text-xs font-semibold"
                        >
                            {deleting ? 'Deleting...' : 'Yes, Delete'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
