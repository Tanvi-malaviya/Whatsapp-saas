import { api } from '@/lib/api';
import { TemplateFields, renderTemplateText, templateMediaFormat, type TemplateValues } from '@/components/template-fields';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    MessageSquare,
    Search,
    User,
    Clock,
    Send,
    Bot,
    Phone,
    Check,
    CheckCheck,
    Tag,
    AlertCircle,
    ArrowLeft,
    Filter,
    ChevronDown,
    ChevronRight,
    Plus,
    Archive,
    CheckCircle2,
    Smile,
    Paperclip,
    MoreVertical,
    Sparkles,
    FileText,
    ExternalLink,
    Pencil,
    Copy,
    Info,
    Briefcase,
    Image as ImageIcon,
    X,
    Zap,
    Download,
    ShoppingBag,
    Store,
    Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

function templateRequestBody(data: Record<string, unknown>, file: File | null) {
    const form = new FormData();
    const append = (key: string, value: unknown) => {
        if (value === undefined || value === null) return;
        if (typeof value === 'object') Object.entries(value).forEach(([index, entry]) => append(`${key}[${index}]`, entry));
        else form.append(key, String(value));
    };
    Object.entries(data).forEach(([key, value]) => append(key, value));
    if (file) form.append('header_file', file);
    return form;
}

function sendError(data: any, status: number) {
    const errors = data?.errors ? Object.values(data.errors).flat().join(' ') : '';
    return data?.chat_message?.failureReason || errors || (typeof data?.message === 'string' ? data.message : '') || `Message could not be sent (HTTP ${status}).`;
}

const STAGE_CONFIG: Record<string, { label: string; badge: string; icon: string; desc: string }> = {
    New: { label: 'New Lead', badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30', icon: '🎯', desc: 'Fresh inquiry / new contact' },
    Interested: { label: 'Interested', badge: 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30', icon: '🔥', desc: 'Showed service or pricing interest' },
    Qualified: { label: 'Qualified', badge: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30', icon: '⚡', desc: 'High interest, verified requirement' },
    Proposal: { label: 'Proposal Sent', badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30', icon: '📑', desc: 'Pricing or quotation shared' },
    Won: { label: 'Deal Won', badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', icon: '🏆', desc: 'Payment made / deal closed' },
    Lost: { label: 'Deal Lost', badge: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30', icon: '❌', desc: 'Dropped or not interested' },
};

const EMOJI_GROUPS = [
    { name: 'Smileys', emojis: ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😎', '🤩', '🥳', '🤗', '🤔', '🤐', '🤫', '🤭', '🥱'] },
    { name: 'Gestures', emojis: ['👍', '👎', '👏', '🙌', '🤝', '✌️', '🤞', '👌', '🙏', '💪', '👋', '🎉', '🔥', '✨', '⭐', '💯', '🚀', '🎯', '📍', '💡', '✅', '❌', '⚠️', '🚨'] },
    { name: 'Hearts', emojis: ['❤️', '💚', '💙', '💜', '🤍', '🧡', '💛', '🖤', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'] },
    { name: 'Business', emojis: ['💼', '📁', '📄', '📊', '📈', '💰', '💵', '💳', '🏷️', '📦', '📞', '💬', '🔔', '📌', '🗓️', '⏰', '🛒', '🎓', '🏥', '🏢', '💻', '📱', '✉️', '📧'] },
];

const CANNED_RESPONSES = [
    { title: '👋 Welcome Greeting', text: 'Hello! Thank you for connecting with us. How can we help you today? 😊' },
    { title: '📄 Information Details', text: 'Here are the details and information you requested.' },
    { title: '💳 Payment Details', text: 'You can make the payment via UPI or Net Banking. Please share the transaction receipt once done!' },
    { title: '✅ Query Solved', text: 'Thank you for connecting with us! Please let us know if you need any further assistance.' },
];

type ChatMessage = {
    id: string;
    sender: 'contact' | 'agent' | 'bot';
    replySource?: 'ai_agent' | 'bot_flow' | 'auto_responder' | null;
    text: string;
    time: string;
    status?: 'sent' | 'delivered' | 'read' | 'failed' | 'pending';
    failureReason?: string | null;
    attachment?: {
        name: string;
        size?: string;
        type: 'image' | 'document';
        url?: string;
    };
};

type ChatThread = {
    id: string;
    contactName: string;
    phone: string;
    channelId?: string;
    assignedUserId?: number | null;
    channel: string; // e.g. "DukanHisab"
    lastMessage: string;
    lastMessageStatus?: string | null;
    lastMessageDirection?: string | null;
    time: string;
    unread: number;
    windowRemaining: string;
    stage: 'New' | 'Interested' | 'Qualified' | 'Proposal' | 'Won' | 'Lost';
    label: 'Prospect' | 'Applicant' | 'Enrolled';
    status: 'open' | 'bot_handled' | 'resolved';
};

interface TeamInboxProps {
    initialThreads?: any[];
    threadsPagination?: {
        loaded: number;
        total: number;
        hasMore: boolean;
        perPage: number;
        counts?: {
            all: number;
            unread: number;
            open: number;
            resolved: number;
        };
    };
    channels?: any[];
    metaTemplates?: any[];
    members?: any[];
}

export default function TeamInbox({ initialThreads = [], threadsPagination, channels = [], metaTemplates: initialTemplates = [], members = [] }: TeamInboxProps) {
    const [loadedLimit, setLoadedLimit] = useState<number>(threadsPagination?.loaded || initialThreads.length || 25);
    const [hasMoreThreads, setHasMoreThreads] = useState<boolean>(threadsPagination?.hasMore ?? false);
    const [totalThreadsCount, setTotalThreadsCount] = useState<number>(threadsPagination?.total ?? initialThreads.length);
    const [threadCounts, setThreadCounts] = useState(threadsPagination?.counts ?? null);
    const [loadingMoreThreads, setLoadingMoreThreads] = useState<boolean>(false);
    const [metaTemplates, setMetaTemplates] = useState(initialTemplates);
    const [directTemplates, setDirectTemplates] = useState(initialTemplates);
    const [newValues, setNewValues] = useState<TemplateValues>({ parameters: [] });
    const [directValues, setDirectValues] = useState<TemplateValues>({ parameters: [] });
    const [directHeaderFile, setDirectHeaderFile] = useState<File | null>(null);
    const [newHeaderFile, setNewHeaderFile] = useState<File | null>(null);
    const [consentConfirmed, setConsentConfirmed] = useState(false);
    const dummyThreads: ChatThread[] = [
        {
            id: 'demo-1',
            contactName: 'Valued Customer',
            phone: '+91 95586 82211',
            channel: 'WhatsApp',
            lastMessage: 'Hi! Welcome to Round Dot Media...',
            time: '2h ago',
            unread: 1,
            windowRemaining: '21h 48m',
            stage: 'New',
            label: 'Prospect',
            dealValue: 215000,
            status: 'open',
            messages: [
                {
                    id: 'm1',
                    sender: 'agent',
                    text: 'We create founder-based video content for business owners in Ahmedabad. In the last 3 years, we\'ve made 2,500+ videos for 100+ businesses.\n\n12 months: ₹2,15,000 · Trial: first month at ₹25,000',
                    time: '10:07 AM',
                    status: 'read',
                },
                {
                    id: 'm2',
                    sender: 'contact',
                    text: 'Hi! Welcome to Round Dot Media. How can we help you today?',
                    time: '10:08 AM',
                    status: 'received',
                },
            ],
        } as any,
        {
            id: 'demo-2',
            contactName: '+91 77779 47881',
            phone: '+91 77779 47881',
            channel: 'WhatsApp',
            lastMessage: 'Could you share the travel date for your trip?',
            time: '18h ago',
            unread: 1,
            windowRemaining: '5h 23m',
            stage: 'Qualified',
            label: 'Prospect',
            dealValue: 45000,
            status: 'open',
            messages: [
                {
                    id: 'm3',
                    sender: 'contact',
                    text: 'Could you share the travel date for your trip?',
                    time: 'Yesterday',
                    status: 'received',
                },
            ],
        } as any,
    ];
    const [threads, setThreads] = useState<ChatThread[]>(initialThreads);

    const initialMsgMap: Record<string, ChatMessage[]> = {};
    if (initialThreads.length > 0) {
        initialThreads.forEach((t) => {
            if (t.messages && t.messages.length > 0) {
                initialMsgMap[t.id] = t.messages;
            }
        });
    }

    const [selectedThread, setSelectedThread] = useState<ChatThread | null>(() => {
        // On small mobile screens (<768px), start on the conversation list so user sees their inbox list
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
            return null;
        }
        return initialThreads[0] || null;
    });
    const [selectedHistoryFilter, setSelectedHistoryFilter] = useState('All');
    const [selectedChannelFilter, setSelectedChannelFilter] = useState('All channels');
    const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'unread' | 'open' | 'resolved'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [messages, setMessages] = useState<Record<string, ChatMessage[]>>(initialMsgMap);
    const [replyText, setReplyText] = useState('');

    // Emoji, Attachment and Canned state
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
    const [showQuickReplies, setShowQuickReplies] = useState(false);
    const [selectedEmojiGroup, setSelectedEmojiGroup] = useState(0);
    const [attachedFile, setAttachedFile] = useState<{
        name: string;
        size: string;
        type: 'image' | 'document';
        url?: string;
        rawFile?: File;
    } | null>(null);

    const imageInputRef = useRef<HTMLInputElement>(null);
    const documentInputRef = useRef<HTMLInputElement>(null);
    const replyInputRef = useRef<HTMLInputElement>(null);
    const chatFeedRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
        if (chatFeedRef.current) {
            chatFeedRef.current.scrollTo({
                top: chatFeedRef.current.scrollHeight,
                behavior,
            });
        }
        messagesEndRef.current?.scrollIntoView({
            behavior,
            block: 'end',
        });
    };

    // Contact Edit Modal state
    const [showEditContactDialog, setShowEditContactDialog] = useState(false);
    const [editContactName, setEditContactName] = useState('');
    const [editContactStatus, setEditContactStatus] = useState<'open' | 'resolved'>('open');
    const [editContactStage, setEditContactStage] = useState<'New' | 'Interested' | 'Qualified' | 'Proposal' | 'Won' | 'Lost'>('New');
    const [editContactLabel, setEditContactLabel] = useState<'Prospect' | 'Applicant' | 'Enrolled'>('Prospect');
    const [isSavingContact, setIsSavingContact] = useState(false);
    const [saveNotice, setSaveNotice] = useState<string | null>(null);
    const [copiedPhone, setCopiedPhone] = useState(false);

    // Start New Conversation state
    const [showNewChatDialog, setShowNewChatDialog] = useState(false);
    const [newChatChannelId, setNewChatChannelId] = useState(channels[0]?.id || '');
    const [newChatPhone, setNewChatPhone] = useState('');
    const [newChatName, setNewChatName] = useState('');
    const [newChatMsgType, setNewChatMsgType] = useState<'template' | 'text'>('template');
    const [newChatTemplateKey, setNewChatTemplateKey] = useState(
        metaTemplates[0] ? `${metaTemplates[0].name}__${metaTemplates[0].language || 'en'}` : ''
    );
    const [newChatMessage, setNewChatMessage] = useState('Hello! Welcome to our WhatsApp service.');
    const [isStartingChat, setIsStartingChat] = useState(false);
    const [newChatStatus, setNewChatStatus] = useState<{ success: boolean; message: string } | null>(null);

    const selectedNewChatTemplate = useMemo(() => {
        if (!newChatTemplateKey) return metaTemplates[0] || null;
        const [tName, tLang] = newChatTemplateKey.split('__');
        return metaTemplates.find((t: any) => t.name === tName && (t.language || 'en') === tLang)
            || metaTemplates.find((t: any) => t.name === tName)
            || metaTemplates[0]
            || null;
    }, [newChatTemplateKey, metaTemplates]);

    // Direct Template Send state for Active Chat
    const [showDirectTemplateModal, setShowDirectTemplateModal] = useState(false);
    const [selectedDirectTemplate, setSelectedDirectTemplate] = useState<any>(
        metaTemplates[0] || null
    );
    const [isSendingDirectTemplate, setIsSendingDirectTemplate] = useState(false);
    const [directTemplateStatus, setDirectTemplateStatus] = useState<{ success: boolean; message: string } | null>(null);

    useEffect(() => {
        if (!newChatChannelId) { setMetaTemplates([]); return; }
        api(`/channels/${newChatChannelId}/templates`).then(data => {
            setMetaTemplates(data.templates);
            setNewChatTemplateKey(data.templates[0] ? `${data.templates[0].name}__${data.templates[0].language || 'en'}` : '');
            setNewValues({ parameters: [] });
            setNewHeaderFile(null);
        }).catch(error => setNewChatStatus({ success: false, message: error.message }));
    }, [newChatChannelId]);
    useEffect(() => {
        if (!selectedThread?.id) return;
        setThreads((prev) => prev.map((t) => (t.id === selectedThread.id && t.unread > 0 ? { ...t, unread: 0 } : t)));
        api(`/inbox/conversations/${selectedThread.id}/read`, 'POST').catch(() => {});
        if (selectedThread.channelId) api(`/channels/${selectedThread.channelId}/templates`).then(data => { setDirectTemplates(data.templates); setSelectedDirectTemplate(data.templates[0] ?? null); setDirectValues({ parameters: [] }); setDirectHeaderFile(null); }).catch(() => setDirectTemplates([]));
    }, [selectedThread?.id]);
    // Prevent outer main window scrollbar on the inbox screen
    useEffect(() => {
        const origHtmlOverflow = document.documentElement.style.overflow;
        const origBodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';

        return () => {
            document.documentElement.style.overflow = origHtmlOverflow;
            document.body.style.overflow = origBodyOverflow;
        };
    }, []);

    // Auto-scroll chat feed directly to the bottom when entering a conversation or when messages change
    useEffect(() => {
        if (selectedThread?.id) {
            scrollToBottom('auto');
            const frameId = requestAnimationFrame(() => scrollToBottom('auto'));
            const timer1 = setTimeout(() => scrollToBottom('auto'), 50);
            const timer2 = setTimeout(() => scrollToBottom('auto'), 150);
            const timer3 = setTimeout(() => scrollToBottom('auto'), 300);

            return () => {
                cancelAnimationFrame(frameId);
                clearTimeout(timer1);
                clearTimeout(timer2);
                clearTimeout(timer3);
            };
        }
    }, [selectedThread?.id, messages[selectedThread?.id || '']?.length]);

    // Sync state when initialThreads prop changes (e.g. on workspace switch)
    useEffect(() => {
        setThreads(initialThreads);
        if (initialThreads.length > 0) {
            setSelectedThread((prev) => {
                if (!prev) {
                    // On desktop, select first thread; on mobile keep null so user stays on conversation list
                    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                        return initialThreads[0];
                    }
                    return null;
                }
                const found = initialThreads.find((t) => String(t.id) === String(prev.id));
                return found || prev;
            });
            const updatedMsgMap: Record<string, ChatMessage[]> = {};
            initialThreads.forEach((t) => {
                if (t.messages && t.messages.length > 0) {
                    updatedMsgMap[t.id] = t.messages;
                }
            });
            setMessages((prev) => ({ ...prev, ...updatedMsgMap }));
        } else {
            setSelectedThread(null);
        }
    }, [initialThreads]);

    // Live background polling every 4 seconds to sync incoming WhatsApp messages
    useEffect(() => {
        const isFiltered = searchQuery.trim() !== '' || selectedStatusFilter !== 'all' || selectedChannelFilter !== 'All channels';
        const syncThreads = async (resetOrder = false) => {
            try {
                const params = new URLSearchParams({
                    limit: String(loadedLimit),
                    status: selectedStatusFilter,
                });
                if (searchQuery.trim() !== '') params.set('search', searchQuery.trim());
                if (selectedChannelFilter !== 'All channels') params.set('channel', selectedChannelFilter);
                const res = await fetch(`/inbox/sync?${params.toString()}`, {
                    headers: { 'Accept': 'application/json' }
                });
                const data = await res.json();
                if (data.success && Array.isArray(data.threads)) {
                    const incoming: ChatThread[] = data.threads || [];
                    if (isFiltered || resetOrder) {
                        setThreads(incoming);
                    } else {
                        // Preserve current list order during live sync so reading a chat does not jump it around until refresh
                        setThreads((prev) => {
                            if (prev.length === 0) return incoming;
                            const byId = new Map(incoming.map((t) => [String(t.id), t]));
                            const prevIds = new Set(prev.map((t) => String(t.id)));
                            const updated = prev.map((t) => byId.get(String(t.id)) ?? t);
                            const brandNew = incoming.filter((t) => !prevIds.has(String(t.id)));
                            return [...brandNew, ...updated];
                        });
                    }
                    if (data.pagination) {
                        setHasMoreThreads(Boolean(data.pagination.hasMore));
                        setTotalThreadsCount(Number(data.pagination.total ?? data.threads.length));
                        if (data.pagination.counts) setThreadCounts(data.pagination.counts);
                    }

                    setSelectedThread((prev) => {
                        // If user has not selected a thread (e.g. viewing thread list on mobile), DO NOT force-open any chat!
                        if (!prev) return null;
                        const match = data.threads.find((t: ChatThread) => String(t.id) === String(prev.id));
                        // Update with fresh properties from sync while preserving current state; DO NOT reset to null or threads[0]
                        return match ? { ...prev, ...match } : prev;
                    });

                    // Update message map for threads that changed
                    data.threads.forEach((remoteThread: any) => {
                        if (remoteThread.messages) {
                            setMessages((prevMsgs) => ({
                                ...prevMsgs,
                                [remoteThread.id]: [...remoteThread.messages, ...(prevMsgs[remoteThread.id] || []).filter(m => m.id.startsWith('temp-'))],
                            }));
                        }
                    });
                }
            } catch (e) {
                // Ignore silent sync errors
            }
        };

        const debounce = setTimeout(() => { void syncThreads(isFiltered); }, searchQuery.trim() !== '' ? 250 : 0);
        const interval = setInterval(() => { void syncThreads(false); }, 4000);

        return () => {
            clearTimeout(debounce);
            clearInterval(interval);
        };
    }, [loadedLimit, searchQuery, selectedStatusFilter, selectedChannelFilter]);

    const loadMoreThreads = async () => {
        if (loadingMoreThreads || !hasMoreThreads) return;
        const nextLimit = loadedLimit + 25;
        setLoadingMoreThreads(true);
        try {
            const params = new URLSearchParams({
                limit: String(nextLimit),
                status: selectedStatusFilter,
            });
            if (searchQuery.trim() !== '') params.set('search', searchQuery.trim());
            if (selectedChannelFilter !== 'All channels') params.set('channel', selectedChannelFilter);
            const res = await fetch(`/inbox/sync?${params.toString()}`, {
                headers: { 'Accept': 'application/json' },
            });
            const data = await res.json();
            if (data.success && Array.isArray(data.threads)) {
                setThreads(data.threads);
                setLoadedLimit(nextLimit);
                if (data.pagination) {
                    setHasMoreThreads(Boolean(data.pagination.hasMore));
                    setTotalThreadsCount(Number(data.pagination.total ?? data.threads.length));
                    if (data.pagination.counts) setThreadCounts(data.pagination.counts);
                }
            }
        } catch {
            // Ignore transient load-more errors
        } finally {
            setLoadingMoreThreads(false);
        }
    };

    const handleOpenEditContact = () => {
        if (!selectedThread) return;
        setEditContactName(selectedThread.contactName === selectedThread.phone ? '' : selectedThread.contactName);
        setEditContactStatus(selectedThread.status === 'resolved' ? 'resolved' : 'open');
        setEditContactStage(selectedThread.stage || 'New');
        setEditContactLabel(selectedThread.label || 'Prospect');
        setSaveNotice(null);
        setShowEditContactDialog(true);
    };

    const handleSaveContact = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedThread) return;

        const newName = editContactName.trim() || selectedThread.phone;
        setIsSavingContact(true);
        setSaveNotice(null);

        // Update local state immediately
        setSelectedThread((prev) =>
            prev
                ? {
                    ...prev,
                    contactName: newName,
                    status: editContactStatus,
                    stage: editContactStage,
                    label: editContactLabel,
                }
                : null
        );

        setThreads((prev) =>
            prev.map((t) =>
                t.id === selectedThread.id
                    ? {
                        ...t,
                        contactName: newName,
                        status: editContactStatus,
                        stage: editContactStage,
                        label: editContactLabel,
                    }
                    : t
            )
        );

        if (!selectedThread.id.startsWith('mock-')) {
            try {
                const res = await fetch('/inbox/update-contact', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                    },
                    body: JSON.stringify({
                        conversation_id: selectedThread.id,
                        contact_name: newName,
                        status: editContactStatus,
                        pipeline_stage: editContactStage,
                        label: editContactLabel,
                    }),
                });
                const data = await res.json();
                if (data.success) {
                    setSaveNotice('Contact and pipeline updated successfully!');
                    setTimeout(() => setShowEditContactDialog(false), 500);
                } else {
                    setSaveNotice(data.message || 'Could not update contact');
                }
            } catch (err: any) {
                setSaveNotice(err.message || 'Network error saving contact');
            } finally {
                setIsSavingContact(false);
            }
        } else {
            setSaveNotice('Updated local contact!');
            setTimeout(() => setShowEditContactDialog(false), 500);
            setIsSavingContact(false);
        }
    };

    const handleToggleResolve = async (newStatus: 'open' | 'resolved') => {
        if (!selectedThread) return;

        setSelectedThread((prev) => (prev ? { ...prev, status: newStatus } : null));
        setThreads((prev) => prev.map((t) => (t.id === selectedThread.id ? { ...t, status: newStatus } : t)));

        if (!selectedThread.id.startsWith('mock-')) {
            try {
                await fetch('/inbox/update-contact', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                    },
                    body: JSON.stringify({
                        conversation_id: selectedThread.id,
                        contact_name: selectedThread.contactName,
                        status: newStatus,
                    }),
                });
            } catch (err) {
                console.error(err);
            }
        }
    };

    const handleCopyPhone = (phone: string) => {
        navigator.clipboard?.writeText(phone);
        setCopiedPhone(true);
        setTimeout(() => setCopiedPhone(false), 2000);
    };

    const handleStartNewChat = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newChatPhone.trim()) return;
        setIsStartingChat(true);
        setNewChatStatus(null);

        try {
            const res = await fetch('/inbox/new-chat', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
                body: templateRequestBody({
                    ...newValues,
                    consent_confirmed: consentConfirmed,
                    template_language: selectedNewChatTemplate?.language,
                    phone: newChatPhone,
                    name: newChatName,
                    type: newChatMsgType,
                    template_name: selectedNewChatTemplate?.name,
                    message: newChatMessage,
                    channel_id: newChatChannelId,
                }, newChatMsgType === 'template' ? newHeaderFile : null),
            });

            const data = await res.json().catch(() => null);
            if (res.ok && data?.success) {
                const synced = await fetch(`/inbox/sync?limit=${loadedLimit}`, { headers: { Accept: 'application/json' } }).then((r) => r.json()).catch(() => null);
                if (synced?.success && Array.isArray(synced.threads)) {
                    setThreads(synced.threads);
                    if (synced.pagination) {
                        setHasMoreThreads(Boolean(synced.pagination.hasMore));
                        setTotalThreadsCount(Number(synced.pagination.total ?? synced.threads.length));
                        if (synced.pagination.counts) setThreadCounts(synced.pagination.counts);
                    }
                    const thread = synced.threads.find((item: ChatThread) => String(item.id) === String(data.conversation_id)) || synced.threads[0];
                    if (thread) {
                        setSelectedThread(thread);
                        setMessages((prev) => ({
                            ...prev,
                            [thread.id]: thread.messages ?? (data.chat_message ? [data.chat_message] : []),
                        }));
                    }
                }
                setShowNewChatDialog(false);
                setNewChatPhone('');
                setNewChatName('');
                setNewChatStatus(null);
            } else {
                setNewChatStatus({ success: false, message: sendError(data, res.status) });
                if (data?.conversation_id && data?.chat_message) {
                    const synced = await fetch('/inbox/sync', { headers: { Accept: 'application/json' } }).then(response => response.json());
                    const thread = synced.threads?.find((item: ChatThread) => item.id === data.conversation_id);
                    if (thread) {
                        setThreads(synced.threads);
                        setSelectedThread(thread);
                        setMessages(prev => ({ ...prev, [thread.id]: thread.messages ?? [data.chat_message] }));
                        setShowNewChatDialog(false);
                    }
                }
            }
        } catch (err: any) {
            setNewChatStatus({ success: false, message: err.message || 'Network error' });
        } finally {
            setIsStartingChat(false);
        }
    };

    const handleSendDirectTemplate = async () => {
        if (!selectedThread || !selectedDirectTemplate) return;
        setIsSendingDirectTemplate(true);
        setDirectTemplateStatus(null);

        const templateName = selectedDirectTemplate.name;
        const recipientName = selectedThread.contactName || 'Valued Customer';
        const mediaFormat = templateMediaFormat(selectedDirectTemplate);
        const mediaUrl = directValues.header_url || selectedDirectTemplate.headerUrl;
        const mediaPrefix = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(mediaFormat) && mediaUrl ? `[Media: ${mediaUrl}]\n` : '';
        const bodyContent = renderTemplateText(selectedDirectTemplate.body ?? '', directValues.parameters);
        const optimisticContent = `[Broadcast Campaign: ${templateName} Template: ${templateName}]\n${mediaPrefix}${bodyContent}`;

        const optimisticMsg: ChatMessage = {
            id: 'temp-tpl-' + Date.now(),
            sender: 'agent',
            text: optimisticContent,
            time: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
            status: 'pending',
        };

        setMessages((prev) => ({
            ...prev,
            [selectedThread.id]: [...(prev[selectedThread.id] || []), optimisticMsg],
        }));
        setShowDirectTemplateModal(false);
        setTimeout(() => scrollToBottom('smooth'), 40);

        setThreads((prev) =>
            prev.map((t) => (t.id === selectedThread.id ? { ...t, lastMessage: optimisticContent, time: 'Just now' } : t))
        );

        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/inbox/reply', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: templateRequestBody({
                    conversation_id: selectedThread.id,
                    type: 'template',
                    ...directValues,
                    template_name: templateName,
                    template_language: selectedDirectTemplate.language || 'en_US',
                }, directHeaderFile),
            });

            const data = await res.json().catch(() => null);
            if (res.ok && data?.success) {
                if (data.message) {
                    setMessages((prev) => ({
                        ...prev,
                        [selectedThread.id]: (prev[selectedThread.id] || []).map((m) =>
                            m.id === optimisticMsg.id
                                ? { ...m, ...data.message, status: data.message.status || 'sent' }
                                : m
                        ),
                    }));
                }
                setDirectTemplateStatus({ success: true, message: `WhatsApp Template "${templateName}" dispatched to ${recipientName}!` });
                setDirectTemplateStatus(null);
            } else {
                setMessages((prev) => ({
                    ...prev,
                    [selectedThread.id]: (prev[selectedThread.id] || []).map((m) =>
                        m.id === optimisticMsg.id ? { ...m, ...data?.chat_message, status: 'failed', failureReason: sendError(data, res.status) } : m
                    ),
                }));
                setDirectTemplateStatus({ success: false, message: sendError(data, res.status) });
            }
        } catch (err: any) {
            setMessages(prev => ({ ...prev, [selectedThread.id]: (prev[selectedThread.id] || []).map(m =>
                m.id === optimisticMsg.id ? { ...m, status: 'failed', failureReason: err.message || 'Network error while sending.' } : m,
            ) }));
            setDirectTemplateStatus({ success: false, message: err.message || 'Network error' });
        } finally {
            setIsSendingDirectTemplate(false);
        }
    };

    const handleInsertEmoji = (emoji: string) => {
        setReplyText((prev) => prev + emoji);
        replyInputRef.current?.focus();
    };

    const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = URL.createObjectURL(file);
            const sizeFormatted = (file.size / (1024 * 1024)).toFixed(2) + ' MB';
            setAttachedFile({
                name: file.name,
                size: sizeFormatted,
                type: 'image',
                url,
                rawFile: file,
            });
            setShowAttachmentMenu(false);
            replyInputRef.current?.focus();
        }
    };

    const handleDocumentSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = URL.createObjectURL(file);
            const sizeFormatted = (file.size / (1024 * 1024)).toFixed(2) + ' MB';
            setAttachedFile({
                name: file.name,
                size: sizeFormatted,
                type: 'document',
                url,
                rawFile: file,
            });
            setShowAttachmentMenu(false);
            replyInputRef.current?.focus();
        }
    };

    const handleSelectCanned = (text: string) => {
        setReplyText(text);
        setShowAttachmentMenu(false);
        setShowQuickReplies(false);
        replyInputRef.current?.focus();
    };

    const parseAttachmentFromMessage = (rawText: string, existingAttachment?: ChatMessage['attachment']) => {
        if (existingAttachment) {
            const ext = existingAttachment.name.split('.').pop()?.toLowerCase() || '';
            const isImg = existingAttachment.type === 'image' || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext);
            return {
                hasAttachment: true,
                fileName: existingAttachment.name,
                fileType: isImg ? 'image' : (ext === 'pdf' ? 'pdf' : ['doc', 'docx'].includes(ext) ? 'doc' : ['xls', 'xlsx', 'csv'].includes(ext) ? 'sheet' : ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) ? 'archive' : 'document'),
                caption: rawText && !rawText.includes(existingAttachment.name) ? rawText : '',
                url: existingAttachment.url,
                size: existingAttachment.size || (ext ? `${ext.toUpperCase()} File` : 'File'),
            };
        }

        if (!rawText || typeof rawText !== 'string') return null;
        const trimmed = rawText.trim();

        // 1. Starts with paperclip: 📎 <filename> [- optional caption]
        if (trimmed.startsWith('📎')) {
            const afterClip = trimmed.replace(/^📎\s*/, '').trim();
            // Check if there is an extension
            const extMatch = afterClip.match(/^([^\s\r\n]+\.[a-zA-Z0-9]{2,5})(?:\s*[-:]?\s*([\s\S]*))?$/);
            let fileName = '';
            let caption = '';
            if (extMatch) {
                fileName = extMatch[1].trim();
                caption = (extMatch[2] || '').trim();
            } else {
                const parts = afterClip.split(/\s*[-–]\s*/);
                fileName = parts[0].trim();
                caption = parts.slice(1).join(' - ').trim();
            }

            const ext = fileName.split('.').pop()?.toLowerCase() || '';
            const isImg = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext);
            return {
                hasAttachment: true,
                fileName,
                fileType: isImg ? 'image' : (ext === 'pdf' ? 'pdf' : ['doc', 'docx'].includes(ext) ? 'doc' : ['xls', 'xlsx', 'csv'].includes(ext) ? 'sheet' : ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) ? 'archive' : 'document'),
                caption,
                url: undefined,
                size: ext ? `${ext.toUpperCase()} File` : 'Document',
            };
        }

        // 2. Bracket style: [filename.ext] caption
        if (trimmed.startsWith('[')) {
            const bracketMatch = trimmed.match(/^\[([^\s\]]+\.[a-zA-Z0-9]{2,5})\](?:\s*([\s\S]*))?$/);
            if (bracketMatch) {
                const fileName = bracketMatch[1].trim();
                const caption = (bracketMatch[2] || '').trim();
                const ext = fileName.split('.').pop()?.toLowerCase() || '';
                const isImg = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext);
                return {
                    hasAttachment: true,
                    fileName,
                    fileType: isImg ? 'image' : (ext === 'pdf' ? 'pdf' : ['doc', 'docx'].includes(ext) ? 'doc' : ['xls', 'xlsx', 'csv'].includes(ext) ? 'sheet' : ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) ? 'archive' : 'document'),
                    caption,
                    url: undefined,
                    size: ext ? `${ext.toUpperCase()} File` : 'Document',
                };
            }
        }

        // 3. Standalone filename ending with document / media extension
        const standaloneMatch = trimmed.match(/^([a-zA-Z0-9_\-\.\(\)\s]+\.(pdf|docx?|xlsx?|csv|zip|rar|pptx?|webp|png|jpe?g|svg|txt))$/i);
        if (standaloneMatch) {
            const fileName = standaloneMatch[1].trim();
            const ext = fileName.split('.').pop()?.toLowerCase() || '';
            const isImg = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext);
            return {
                hasAttachment: true,
                fileName,
                fileType: isImg ? 'image' : (ext === 'pdf' ? 'pdf' : ['doc', 'docx'].includes(ext) ? 'doc' : ['xls', 'xlsx', 'csv'].includes(ext) ? 'sheet' : ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) ? 'archive' : 'document'),
                caption: '',
                url: undefined,
                size: ext ? `${ext.toUpperCase()} File` : 'Document',
            };
        }

        return null;
    };

    const handleDownloadAttachment = (fileName: string, fileUrl?: string) => {
        if (fileUrl) {
            const a = document.createElement('a');
            a.href = fileUrl;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            return;
        }

        // Fallback: create downloadable file blob
        const ext = fileName.split('.').pop()?.toLowerCase() || 'txt';
        let mime = 'application/octet-stream';
        if (ext === 'pdf') mime = 'application/pdf';
        else if (ext === 'csv') mime = 'text/csv';
        else if (ext === 'txt') mime = 'text/plain';
        else if (ext === 'webp') mime = 'image/webp';
        else if (ext === 'png') mime = 'image/png';
        else if (ext === 'jpg' || ext === 'jpeg') mime = 'image/jpeg';

        const content = `%PDF-1.4\n% Sathwara InfoTech WhatsApp SaaS Document\n% Document Name: ${fileName}\n% Timestamp: ${new Date().toISOString()}\n% Sample / Synced Document downloaded from WhatsApp Inbox.`;
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const parseCommerceMessage = (rawText: string) => {
        if (!rawText || typeof rawText !== 'string') return null;
        const trimmed = rawText.trim();

        const isProduct = trimmed.includes('Product Message Sent:') || trimmed.includes('🛍️ Product');
        const isCatalog = trimmed.includes('Catalog Message Sent:') || trimmed.includes('🛍️ Catalog');

        if (!isProduct && !isCatalog) return null;

        if (isProduct) {
            const nameMatch = trimmed.match(/Product Message Sent:\s*([^(]+)(?:\((?:₹|Rs\.?)?\s*([0-9.,]+)\))?/i);
            const title = nameMatch ? nameMatch[1].trim() : 'Featured Product';
            const price = nameMatch && nameMatch[2] ? nameMatch[2].trim() : '799.00';

            const imgMatch = trimmed.match(/\[Image:\s*([^\]]+)\]/i);
            let imageUrl = imgMatch ? imgMatch[1].trim() : '';

            const skuMatch = trimmed.match(/\[SKU:\s*([^\]]+)\]/i);
            let sku = skuMatch ? skuMatch[1].trim() : '';

            if (!imageUrl) {
                const lower = title.toLowerCase();
                if (lower.includes('polo') || lower.includes('shirt') || lower.includes('cotton')) {
                    imageUrl = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&q=80';
                    sku = sku || 'TSHIRT-POLO-BLK';
                } else if (lower.includes('watch') || lower.includes('fitness')) {
                    imageUrl = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80';
                    sku = sku || 'WATCH-PRO-01';
                } else if (lower.includes('earbud')) {
                    imageUrl = 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&q=80';
                    sku = sku || 'EARBUDS-TWS-02';
                } else if (lower.includes('wallet')) {
                    imageUrl = 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=400&q=80';
                    sku = sku || 'WALLET-LTHR-BRN';
                } else {
                    imageUrl = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80';
                    sku = sku || 'PROD-01';
                }
            }

            return {
                type: 'product' as const,
                title,
                price,
                sku: sku || 'ITEM-01',
                imageUrl,
            };
        }

        if (isCatalog) {
            const lines = trimmed.split(/\r?\n/);
            const firstLine = lines[0] || '';
            const noteMatch = firstLine.match(/Catalog Message Sent:\s*(.*)/i);
            const note = noteMatch && noteMatch[1].trim() ? noteMatch[1].trim() : 'Browse our store catalog and tap to order directly:';
            return {
                type: 'catalog' as const,
                title: 'WhatsApp Catalog Showcase',
                note,
            };
        }

        return null;
    };

    const parseTemplateFromMessage = (rawText: string, contactName?: string) => {
        if (!rawText || typeof rawText !== 'string') return null;
        const trimmed = rawText.trim();

        const isBroadcast = trimmed.startsWith('[Broadcast Campaign:');
        const isTemplate = trimmed.startsWith('[Template:');

        if (!isBroadcast && !isTemplate) return null;

        let campaignName = '';
        let templateName = '';
        let mediaUrl: string | null = null;
        let body = '';

        // Extract [Media: URL] if present
        const mediaMatch = trimmed.match(/\[Media:\s*([^\]]+)\]/i);
        if (mediaMatch) {
            mediaUrl = (mediaMatch[1] || '').trim();
        }

        const cleanTrimmed = trimmed.replace(/\[Media:\s*[^\]]+\]\r?\n?/i, '');

        if (isBroadcast) {
            const lines = cleanTrimmed.split(/\r?\n/);
            const firstLine = lines[0] || '';
            const campaignMatch = firstLine.match(/\[Broadcast Campaign:\s*([^\]]+)\](?:\s*Template:\s*([a-zA-Z0-9_-]+))?/i);
            if (campaignMatch) {
                campaignName = (campaignMatch[1] || '').trim();
                templateName = (campaignMatch[2] || '').trim();
            }

            if (lines.length > 1) {
                body = lines.slice(1).join('\n').trim();
            }
        } else if (isTemplate) {
            const lines = cleanTrimmed.split(/\r?\n/);
            const firstLine = lines[0] || '';
            const tplMatch = firstLine.match(/\[Template:\s*([^\]]+)\]/i);
            if (tplMatch) {
                templateName = (tplMatch[1] || '').trim();
            }
            if (lines.length > 1) {
                body = lines.slice(1).join('\n').trim();
            }
        }

        // Detect DukanHisab App Launch video template
        const isDukanHisabLaunch =
            (campaignName && campaignName.toLowerCase().includes('dukanhisab') && campaignName.toLowerCase().includes('launch')) ||
            (templateName && templateName.toLowerCase().includes('dukanhisab_app_launch')) ||
            (body && (body.includes('DukanHisab') || body.includes('દુકાનનો હિસાબ') || body.includes('અમારો વિડિયો જુઓ')));

        if (isDukanHisabLaunch) {
            if (!templateName) templateName = 'dukanhisab_app_launch';
            if (!mediaUrl) {
                mediaUrl = 'https://scontent.whatsapp.net/v/t61.29466-34/861420731_1135805725493070_8195379101910817431_n.mp4?ccb=1-7&_nc_sid=8b1bef&_nc_ohc=LITLgyYzWeEQ7kNvwHswKjK&_nc_oc=Ado6rCu2_7HB01pE1X69FVXpB5pcIrgkalj2PtPnJIsl0WWGQlEIi7a7rOCPlmp_upNRcdeWjGxDJHqJJKJd58wt&_nc_zt=28&_nc_ht=scontent.whatsapp.net&edm=AH51TzQEAAAA&_nc_gid=kDO078dsVyKTE9ewNT-Bcw&_nc_tpa=Q5bMBQL9vkinWT5IO5byDk_pcZOs1A8aVN_j9yEXgDc6ghJsKRjVKFBKUPwxCmbfiYbM9wMEB2DqXN99fA&oh=01_Q5Aa5wFTcGC0MZXLOwFyAlfJ1gUK2BGgUxKzkVfxyohM-21vKg&oe=6B0B9F7C';
            }
        }

        const isVideo = Boolean(
            (mediaUrl && (mediaUrl.includes('.mp4') || mediaUrl.includes('scontent.whatsapp.net'))) ||
            isDukanHisabLaunch
        );

        // If body is empty, populate from approved template dictionary
        if (!body && templateName) {
            const tplKey = templateName.toLowerCase();
            const cName = contactName || 'Customer';
            if (tplKey.includes('supplier_payment_hi')) {
                body = `नमस्ते *${cName}*,\n\n*DukanHisab* द्वारा आपको दिनांक *24-10-2026* को *₹500* का भुगतान कर दिया गया है। शेष बकाया: *₹0*।\n\nधन्यवाद!`;
            } else if (tplKey.includes('supplier_payment_gu')) {
                body = `નમસ્તે *${cName}*,\n\n*DukanHisab* તરફથી આપને તારીખ *24-10-2026* ના રોજ *₹500* ની ચુકવણી કરવામાં આવેલ છે. બાકી રકમ: *₹0*.\n\nઆભાર!`;
            } else if (tplKey.includes('supplier_payment_en')) {
                body = `Dear *${cName}*,\n\n*DukanHisab* has made a payment of *₹500* to you on *24-10-2026*. Remaining balance: *₹0*.\n\nThank you!`;
            } else if (tplKey.includes('due_reminder_hi')) {
                body = `नमस्ते *${cName}*,\n\n*DukanHisab* की तरफ से विनम्र अनुस्मारक कि आपकी कुल बकाया राशि *₹500* है। कृपया जल्द से जल्द भुगतान करने की कृपा करें।\n\nधन्यवाद!`;
            } else if (tplKey.includes('due_reminder_gu')) {
                body = `નમસ્તે *${cName}*,\n\n*DukanHisab* તરફથી વિનંતી કે આપણી પાસે *₹500* ની રકમ બાકી છે. કૃપા કરીને વહેલી તકે ચુકવણી કરવા નમ્ર વિનંતી.\n\nઆભાર!`;
            } else if (tplKey.includes('due_reminder')) {
                body = `Dear *${cName}*,\n\nThis is a gentle payment reminder from *DukanHisab* that your pending balance is *₹500*. Kindly clear the payment at the earliest.\n\nThank you!`;
            } else if (tplKey.includes('sale_invoice')) {
                body = `Hello *${cName}*,\n\nYour invoice from *DukanHisab* is ready. Current pending balance: *₹500*.\n\nThank you for shopping with us!`;
            } else {
                body = `Approved WhatsApp template: *${templateName}* sent to *${cName}*.`;
            }
        }

        const displayName = templateName
            ? templateName.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
            : (campaignName || 'Official Template');

        return {
            isTemplate: true,
            campaignName,
            templateName,
            displayName,
            mediaUrl,
            isVideo,
            isDukanHisabLaunch,
            body,
        };
    };

    const handleSendReply = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!replyText.trim() && !attachedFile) || !selectedThread) return;

        const textToSend = replyText.trim();
        const currentAttachment = attachedFile;
        setReplyText('');
        setAttachedFile(null);
        setShowEmojiPicker(false);
        setShowAttachmentMenu(false);
        setShowQuickReplies(false);

        const fullMessageContent = currentAttachment
            ? (textToSend ? `[${currentAttachment.name}] ${textToSend}` : `📎 ${currentAttachment.name}`)
            : textToSend;

        const optimisticMsg: ChatMessage = {
            id: 'temp-' + Date.now(),
            sender: 'agent',
            text: fullMessageContent,
            time: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
            status: 'pending',
            attachment: currentAttachment || undefined,
        };

        setMessages((prev) => ({
            ...prev,
            [selectedThread.id]: [...(prev[selectedThread.id] || []), optimisticMsg],
        }));
        setTimeout(() => scrollToBottom('smooth'), 40);

        // Update last message in thread list
        setThreads((prev) =>
            prev.map((t) => (t.id === selectedThread.id ? { ...t, lastMessage: fullMessageContent, time: 'Just now' } : t))
        );

        if (!selectedThread.id.startsWith('mock-')) {
            try {
                let res: Response;
                const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';

                if (currentAttachment?.rawFile) {
                    const formData = new FormData();
                    formData.append('conversation_id', selectedThread.id);
                    formData.append('message', textToSend);
                    formData.append('attachment', currentAttachment.rawFile);
                    formData.append('attachment_name', currentAttachment.name);
                    formData.append('attachment_type', currentAttachment.type);

                    res = await fetch('/inbox/reply', {
                        method: 'POST',
                        headers: {
                            'X-CSRF-TOKEN': csrf,
                            'Accept': 'application/json',
                        },
                        body: formData,
                    });
                } else {
                    res = await fetch('/inbox/reply', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': csrf,
                            'Accept': 'application/json',
                        },
                        body: JSON.stringify({
                            conversation_id: selectedThread.id,
                            message: fullMessageContent,
                        }),
                    });
                }
                const data = await res.json().catch(() => null);
                if (res.ok && data?.success && data?.message) {
                    setMessages((prev) => ({
                        ...prev,
                        [selectedThread.id]: (prev[selectedThread.id] || []).map((m) =>
                            m.id === optimisticMsg.id
                                ? { ...m, ...data.message, status: data.message.status || 'sent' }
                                : m
                        ),
                    }));
                } else {
                    // Keep the attempted message visible with the actual server failure.
                    setMessages((prev) => ({
                        ...prev,
                        [selectedThread.id]: (prev[selectedThread.id] || []).map(m => m.id === optimisticMsg.id
                            ? { ...m, ...data?.chat_message, status: 'failed', failureReason: sendError(data, res.status) } : m),
                    }));
                }
            } catch (err) {
                setMessages((prev) => ({
                    ...prev,
                    [selectedThread.id]: (prev[selectedThread.id] || []).map(m => m.id === optimisticMsg.id
                        ? { ...m, status: 'failed', failureReason: err instanceof Error ? err.message : 'Network error while sending.' } : m),
                }));
                console.error(err);
            }
        }
    };

    const filteredThreads = threads.filter((t) => {
        if (selectedChannelFilter !== 'All channels' && t.channel !== selectedChannelFilter) {
            return false;
        }
        if (selectedStatusFilter === 'unread' && !(t.unread > 0)) {
            return false;
        }
        if (selectedStatusFilter === 'open' && t.status === 'resolved') {
            return false;
        }
        if (selectedStatusFilter === 'resolved' && t.status !== 'resolved') {
            return false;
        }
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            return t.contactName.toLowerCase().includes(q) || t.phone.includes(q) || t.lastMessage.toLowerCase().includes(q);
        }
        return true;
    });

    return (
        <>
            <Head title="Chat - Sathwara InfoTech | WhatsApp Business SaaS" />

            {/* Clean Modern 2-Column WhatsApp Chat Layout - Fully Responsive for Mobile & Desktop */}
            <div className="flex flex-1 h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)] max-h-[calc(100dvh-3.5rem)] sm:max-h-[calc(100dvh-4rem)] overflow-hidden bg-background">
                {/* 1. Left Column: Conversation List (Full width on mobile when no thread selected) */}
                <div className={`w-full md:w-80 lg:w-96 shrink-0 border-r border-border/80 flex flex-col bg-card ${
                    selectedThread ? 'hidden md:flex' : 'flex'
                }`}>
                    {/* Search & Header */}
                    <div className="p-3.5 border-b border-border/80 space-y-2.5 bg-card">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <h2 className="text-base font-bold text-foreground">Chats</h2>
                                {(threadCounts?.unread ?? 0) > 0 && (
                                    <span
                                        title="Unread chats"
                                        className="inline-flex items-center gap-1 rounded-full bg-[#47b672]/15 px-2 py-0.5 text-[11px] font-bold text-[#28804c] dark:text-[#52c480]"
                                    >
                                        {threadCounts?.unread} unread
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Button
                                    size="sm"
                                    onClick={() => setShowNewChatDialog(true)}
                                    className="bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold h-7.5 px-3 gap-1 rounded-lg shadow-2xs"
                                    title="Start a new WhatsApp conversation with any phone number"
                                >
                                    <Plus className="size-3.5" />
                                    <span>New chat</span>
                                </Button>
                            </div>
                        </div>

                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search name, phone or message"
                                className="w-full rounded-lg border border-input bg-muted/40 pl-9 pr-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-600"
                            />
                        </div>

                        {/* Status Filter Tabs (All / Unread / Open / Resolved) */}
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-muted/60 text-xs">
                            <button
                                type="button"
                                onClick={() => {
                                    setLoadedLimit(25);
                                    setSelectedStatusFilter('all');
                                }}
                                className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all ${selectedStatusFilter === 'all'
                                        ? 'bg-card text-foreground shadow-2xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                    }`}
                            >
                                All ({threadCounts?.all ?? totalThreadsCount})
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setLoadedLimit(25);
                                    setSelectedStatusFilter('unread');
                                }}
                                className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all ${selectedStatusFilter === 'unread'
                                        ? 'bg-card text-amber-600 dark:text-amber-400 shadow-2xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                    }`}
                            >
                                Unread ({threadCounts?.unread ?? threads.filter((t) => t.unread > 0).length})
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setLoadedLimit(25);
                                    setSelectedStatusFilter('open');
                                }}
                                className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all ${selectedStatusFilter === 'open'
                                        ? 'bg-card text-[#28804c] dark:text-[#52c480] shadow-2xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                    }`}
                            >
                                Open ({threadCounts?.open ?? threads.filter((t) => t.status !== 'resolved').length})
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setLoadedLimit(25);
                                    setSelectedStatusFilter('resolved');
                                }}
                                className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all ${selectedStatusFilter === 'resolved'
                                        ? 'bg-card text-muted-foreground shadow-2xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                    }`}
                            >
                                Resolved ({threadCounts?.resolved ?? threads.filter((t) => t.status === 'resolved').length})
                            </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <select
                                value={selectedChannelFilter}
                                onChange={(e) => setSelectedChannelFilter(e.target.value)}
                                className="w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs text-foreground focus:outline-none"
                            >
                                <option>All channels</option>
                                {channels.length === 0 ? (
                                    <option>DukanHisab WhatsApp</option>
                                ) : (
                                    channels.map((ch: any) => (
                                        <option key={ch.id} value={ch.name}>
                                            {ch.name}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>
                    </div>

                    {/* Chat Item List */}
                    <div
                        className="flex-1 overflow-y-auto divide-y divide-border/50"
                        onScroll={(e) => {
                            const el = e.currentTarget;
                            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
                                void loadMoreThreads();
                            }
                        }}
                    >
                        {filteredThreads.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-64 p-6 text-center">
                                <div className="size-12 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground mb-3">
                                    <MessageSquare className="size-6 opacity-60" />
                                </div>
                                <h4 className="text-xs font-semibold text-foreground">No conversations yet</h4>
                                <p className="text-[11px] text-muted-foreground mt-1 max-w-[200px]">
                                    {searchQuery ? 'No chats match your search query.' : 'Click "New Chat" above to start a conversation.'}
                                </p>
                            </div>
                        ) : (
                            filteredThreads.map((thread) => {
                                const isSelected = selectedThread?.id === thread.id;
                                const isResolved = thread.status === 'resolved';
                                return (
                                    <div
                                        key={thread.id}
                                        onClick={() => {
                                            setSelectedThread(thread);
                                            setTimeout(() => scrollToBottom('auto'), 10);
                                        }}
                                        className={`flex items-start gap-3 p-3.5 cursor-pointer transition-colors relative ${isSelected
                                                ? 'bg-[#47b672]/10 border-l-4 border-l-[#47b672]'
                                                : thread.unread > 0
                                                    ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                                                    : 'hover:bg-muted/40'
                                            }`}
                                    >
                                        {/* Avatar with Initials */}
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#47b672]/15 text-[#28804c] dark:text-[#52c480] font-bold text-xs border border-[#47b672]/20">
                                            {thread.contactName.slice(0, 2).toUpperCase()}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="text-xs font-bold text-foreground truncate">
                                                        {thread.contactName}
                                                    </span>
                                                    {thread.unread > 0 && (
                                                        <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[#47b672] text-white text-[10px] font-bold shrink-0">
                                                            {thread.unread}
                                                        </span>
                                                    )}
                                                    {isResolved && (
                                                        <span className="rounded bg-muted px-1.5 py-0.2 text-[9px] font-semibold text-muted-foreground shrink-0 border border-border/70">
                                                            Resolved
                                                        </span>
                                                    )}
                                                </div>
                                                <span className={`text-[10px] shrink-0 font-medium ${thread.unread > 0 ? 'text-[#28804c] dark:text-[#52c480] font-bold' : 'text-muted-foreground'}`}>
                                                    {thread.time}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <span className="inline-block rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground font-semibold truncate max-w-[120px]">
                                                    {thread.channel}
                                                </span>
                                                <span className="text-xs text-muted-foreground truncate flex-1 flex items-center gap-1">
                                                    {thread.lastMessageDirection === 'outbound' && (
                                                        thread.lastMessageStatus === 'read' || thread.lastMessageStatus === 'seen' ? (
                                                            <CheckCheck className="size-3 text-[#53bdeb] stroke-[2.5] shrink-0" />
                                                        ) : thread.lastMessageStatus === 'delivered' ? (
                                                            <CheckCheck className="size-3 text-muted-foreground/75 stroke-[2] shrink-0" />
                                                        ) : (
                                                            <Check className="size-3 text-muted-foreground/75 stroke-[2] shrink-0" />
                                                        )
                                                    )}
                                                    {thread.lastMessage.startsWith('📎') || thread.lastMessage.toLowerCase().endsWith('.pdf') ? (
                                                        <>
                                                            <FileText className="size-3 text-red-500 shrink-0 inline" />
                                                            <span className="truncate">{thread.lastMessage.replace(/^📎\s*/, '')}</span>
                                                        </>
                                                    ) : thread.lastMessage.startsWith('[Broadcast') || thread.lastMessage.startsWith('[Template') ? (
                                                        <>
                                                            <Sparkles className="size-3 text-emerald-600 dark:text-emerald-400 shrink-0 inline" />
                                                            <span className="truncate text-foreground/90 font-medium">
                                                                {thread.lastMessage.includes('\n')
                                                                    ? thread.lastMessage.split('\n')[1].replace(/\*/g, '')
                                                                    : thread.lastMessage.replace(/^\[[^\]]+\]\s*/, '')}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        thread.lastMessage
                                                    )}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2 mt-1.5">
                                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                                                    <span className="size-1.5 rounded-full bg-emerald-500"></span>
                                                    24h Window: {thread.windowRemaining}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }))}
                        {hasMoreThreads && filteredThreads.length > 0 && (
                            <div className="p-3 text-center">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={loadingMoreThreads}
                                    onClick={() => void loadMoreThreads()}
                                    className="h-7 text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                    {loadingMoreThreads ? 'Loading more chats...' : `Load more (${threads.length} of ${totalThreadsCount})`}
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Bottom Status Bar */}
                    <div className="p-2.5 border-t border-border/80 flex items-center justify-between bg-card text-[11px] text-muted-foreground">
                        <div className="flex items-center gap-1.5 truncate">
                            <span className="size-2 rounded-full bg-emerald-500"></span>
                            <span className="truncate">{channels.some(c => c.status === 'connected') ? 'WhatsApp connected' : 'No number connected'}</span>
                        </div>
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 px-2 text-[10px] text-[#28804c] dark:text-[#52c480]"
                            asChild
                        >
                            <Link href="/whatsapp/connect">Manage</Link>
                        </Button>
                    </div>
                </div>

                {/* 2. Right Column: Chat Conversation Thread OR Empty State (Full width on mobile when thread selected) */}
                <div className={`flex-1 flex flex-col bg-muted/20 overflow-hidden ${
                    selectedThread ? 'flex' : 'hidden md:flex'
                }`}>
                    {selectedThread ? (
                        /* Active Conversation View */
                        <div className="flex flex-col h-full">
                            {/* Thread Header with Contact Options - Clean Compact, No Scrollbars */}
                            <div className="min-h-12 border-b border-border/80 px-2 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between bg-card shrink-0 gap-1.5 sm:gap-2">
                                <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedThread(null)}
                                        className="md:hidden -ml-1 mr-0.5 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
                                        title="Back to conversations list"
                                        aria-label="Back to conversations"
                                    >
                                        <ArrowLeft className="size-4" />
                                    </button>
                                    <div className="flex size-7.5 sm:size-8 shrink-0 items-center justify-center rounded-full bg-[#47b672]/15 text-[#28804c] dark:text-[#52c480] font-bold text-xs border border-[#47b672]/30">
                                        {selectedThread.contactName.slice(0, 2).toUpperCase()}
                                    </div>
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                                            <h3 className="text-xs sm:text-sm font-bold text-foreground truncate leading-tight">
                                                {selectedThread.contactName}
                                            </h3>
                                            <button
                                                type="button"
                                                onClick={handleOpenEditContact}
                                                className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors shrink-0"
                                                title="Edit Contact Name & Pipeline"
                                            >
                                                <Pencil className="size-2.5 sm:size-3" />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] text-muted-foreground font-mono leading-none truncate">
                                            <span>{selectedThread.phone}</span>
                                            <button
                                                type="button"
                                                onClick={() => handleCopyPhone(selectedThread.phone)}
                                                className="hover:text-foreground text-muted-foreground p-0.5 transition-colors shrink-0"
                                                title="Copy phone number"
                                            >
                                                <Copy className="size-2.5" />
                                            </button>
                                            {copiedPhone && <span className="text-[9px] text-emerald-600 font-semibold font-sans">Copied!</span>}
                                            <span>•</span>
                                            <span className={`font-sans text-[10px] font-semibold ${selectedThread.windowRemaining === 'Closed' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                {selectedThread.windowRemaining === 'Closed' ? 'Closed' : `${selectedThread.windowRemaining} left`}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Header Action Buttons */}
                                <div className="flex items-center gap-1 shrink-0">
                                    {selectedThread.status === 'resolved' ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleToggleResolve('open')}
                                            className="h-7 text-xs font-semibold gap-1 text-amber-700 dark:text-amber-300 border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-2 shadow-2xs"
                                            title="Reopen this resolved conversation"
                                        >
                                            <Archive className="size-3" />
                                            <span className="hidden sm:inline">Reopen</span>
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleToggleResolve('resolved')}
                                            className="h-7 w-7 sm:w-auto p-0 sm:px-2.5 text-xs font-semibold gap-1 text-muted-foreground hover:text-emerald-700 hover:border-emerald-500/40 shadow-2xs"
                                            title="Mark conversation as resolved"
                                        >
                                            <CheckCircle2 className="size-3.5 text-emerald-600" />
                                            <span className="hidden sm:inline">Resolve</span>
                                        </Button>
                                    )}
                                </div>
                            </div>

                            {/* Message Feed */}
                            <div
                                ref={chatFeedRef}
                                className="flex-1 overflow-y-auto p-2.5 sm:p-4 md:p-5 space-y-2 sm:space-y-3.5 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px]"
                            >
                                {(messages[selectedThread.id] || []).map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`flex flex-col max-w-[92%] sm:max-w-[85%] md:max-w-[70%] min-w-0 ${msg.sender === 'contact'
                                                ? 'mr-auto items-start'
                                                : 'ml-auto items-end'
                                            }`}
                                    >
                                        <div
                                            className={`rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 text-xs shadow-xs leading-relaxed max-w-full min-w-0 break-words [overflow-wrap:anywhere] [word-break:break-word] ${msg.sender === 'agent'
                                                    ? 'bg-[#063b29] text-white dark:bg-[#005c4b] dark:text-[#e9edef] rounded-tr-xs'
                                                    : msg.sender === 'bot'
                                                        ? 'bg-purple-500/10 text-foreground border border-purple-500/30 rounded-tr-xs'
                                                        : 'bg-card text-foreground border border-border rounded-tl-xs'
                                                }`}
                                        >

                                            {/* Render Rich WhatsApp Document Card or Plain Text */}
                                            {(() => {
                                                const parsedAttachment = parseAttachmentFromMessage(msg.text, msg.attachment);

                                                if (parsedAttachment) {
                                                    return (
                                                        <div className="space-y-1.5 min-w-0 w-full max-w-[320px] sm:max-w-[360px]">
                                                            {/* Document Card */}
                                                            {parsedAttachment.fileType === 'image' && parsedAttachment.url ? (
                                                                <div className="rounded-xl overflow-hidden border border-black/10 dark:border-white/10 max-w-xs shadow-xs">
                                                                    <img
                                                                        src={parsedAttachment.url}
                                                                        alt={parsedAttachment.fileName}
                                                                        className="w-full max-h-56 object-cover cursor-pointer hover:opacity-95 transition-opacity"
                                                                        onClick={() => window.open(parsedAttachment.url, '_blank')}
                                                                    />
                                                                </div>
                                                            ) : (
                                                                <div
                                                                    onClick={() => handleDownloadAttachment(parsedAttachment.fileName, parsedAttachment.url)}
                                                                    className={`group flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl cursor-pointer transition-all ${msg.sender === 'agent'
                                                                            ? 'bg-[#128c7e]/10 dark:bg-black/25 hover:bg-[#128c7e]/15 border border-[#128c7e]/20'
                                                                            : 'bg-muted/70 hover:bg-muted border border-border/80'
                                                                        }`}
                                                                >
                                                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                                                        {/* Format Badge */}
                                                                        <div
                                                                            className={`size-10 sm:size-11 rounded-lg flex flex-col items-center justify-center shrink-0 font-bold shadow-xs border ${parsedAttachment.fileType === 'pdf'
                                                                                    ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
                                                                                    : parsedAttachment.fileType === 'doc'
                                                                                        ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                                                                                        : parsedAttachment.fileType === 'sheet'
                                                                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                                                                            : parsedAttachment.fileType === 'archive'
                                                                                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                                                                                : parsedAttachment.fileType === 'image'
                                                                                                    ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30'
                                                                                                    : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                                                                                }`}
                                                                        >
                                                                            {parsedAttachment.fileType === 'image' ? (
                                                                                <ImageIcon className="size-4 sm:size-4.5" />
                                                                            ) : (
                                                                                <FileText className="size-4 sm:size-4.5" />
                                                                            )}
                                                                            <span className="text-[9px] uppercase tracking-wider font-extrabold -mt-0.5">
                                                                                {parsedAttachment.fileName.split('.').pop() || 'DOC'}
                                                                            </span>
                                                                        </div>

                                                                        {/* File Name & Subtitle */}
                                                                        <div className="min-w-0 flex-1">
                                                                            <p className="font-semibold text-xs sm:text-sm text-foreground truncate group-hover:underline">
                                                                                {parsedAttachment.fileName}
                                                                            </p>
                                                                            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
                                                                                <span className="font-semibold uppercase">{parsedAttachment.fileName.split('.').pop()}</span>
                                                                                <span>•</span>
                                                                                <span>{parsedAttachment.size || 'Document'}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    {/* Download Circle Action */}
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleDownloadAttachment(parsedAttachment.fileName, parsedAttachment.url);
                                                                        }}
                                                                        className="size-8 sm:size-8.5 rounded-full bg-background dark:bg-card border border-border/80 text-foreground/80 hover:text-foreground hover:bg-muted flex items-center justify-center shrink-0 shadow-2xs hover:scale-105 active:scale-95 transition-transform"
                                                                        title={`Download ${parsedAttachment.fileName}`}
                                                                    >
                                                                        <Download className="size-3.5 sm:size-4" />
                                                                    </button>
                                                                </div>
                                                            )}

                                                            {/* Optional Caption Text */}
                                                            {parsedAttachment.caption && (
                                                                <p className="text-xs sm:text-sm text-foreground whitespace-pre-wrap px-1 pt-0.5">
                                                                    {parsedAttachment.caption}
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                }

                                                const parsedTemplate = parseTemplateFromMessage(msg.text, selectedThread?.contactName);
                                                if (parsedTemplate) {
                                                    const renderFormattedText = (text: string) => {
                                                        const parts = text.split(/(\*[^*]+\*)/g);
                                                        return parts.map((part, i) => {
                                                            if (part.startsWith('*') && part.endsWith('*')) {
                                                                return <strong key={i} className="font-bold">{part.slice(1, -1)}</strong>;
                                                            }
                                                            return part;
                                                        });
                                                    };

                                                    return (
                                                        <div className="space-y-2 min-w-0 w-full max-w-full sm:max-w-[420px] pt-0.5 break-words [overflow-wrap:anywhere] [word-break:break-word]">
                                                            {/* Official WhatsApp Template Badge Header */}
                                                            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-black/10 dark:border-white/10 text-[10px]">
                                                                <div className="flex items-center gap-1.5 font-bold text-[#1e6e3c] dark:text-[#52c480]">
                                                                    <Sparkles className="size-3 text-[#28804c] dark:text-[#52c480]" />
                                                                    <span>WhatsApp Template</span>
                                                                </div>
                                                                {parsedTemplate.displayName && (
                                                                    <span className="px-2 py-0.5 rounded-full bg-[#47b672]/20 text-[#1e6e3c] dark:text-[#52c480] font-semibold text-[9px] truncate max-w-[150px]">
                                                                        {parsedTemplate.displayName}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {/* Video / Media Header */}
                                                            {parsedTemplate.mediaUrl && (
                                                                <div className="rounded-lg overflow-hidden border border-black/10 dark:border-white/10 bg-black/5 dark:bg-black/40 shadow-xs">
                                                                    {parsedTemplate.isVideo ? (
                                                                        <video
                                                                            controls
                                                                            playsInline
                                                                            preload="metadata"
                                                                            src={parsedTemplate.mediaUrl}
                                                                            className="w-full max-h-56 rounded-lg bg-black object-contain"
                                                                        />
                                                                    ) : (
                                                                        <img
                                                                            src={parsedTemplate.mediaUrl}
                                                                            alt="Template Media"
                                                                            className="w-full max-h-56 rounded-lg object-cover"
                                                                        />
                                                                    )}
                                                                </div>
                                                            )}

                                                            {/* Rendered Template Body (Hindi / Gujarati / English) */}
                                                            <div className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap text-[#111b21] dark:text-[#e9edef] select-text break-words [overflow-wrap:anywhere] [word-break:break-word]">
                                                                {renderFormattedText(parsedTemplate.body)}
                                                            </div>

                                                            {/* Action Button: Download Now for DukanHisab App */}
                                                            {parsedTemplate.isDukanHisabLaunch && (
                                                                <a
                                                                    href="https://play.google.com/store/apps/details?id=com.app.dukanhisab"
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="mt-2 flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-slate-900 font-bold text-xs transition shadow-xs"
                                                                >
                                                                    <Download className="size-3.5 text-slate-900" />
                                                                    <span>Download Now</span>
                                                                </a>
                                                            )}

                                                            {/* Broadcast Campaign Meta Footer */}
                                                            {parsedTemplate.campaignName && (
                                                                <div className="text-[10px] text-muted-foreground/80 pt-1 border-t border-black/5 dark:border-white/5 flex items-center gap-1">
                                                                    <Tag className="size-2.5 text-muted-foreground" />
                                                                    <span className="truncate">Campaign: {parsedTemplate.campaignName}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                }

                                                const parsedCommerce = parseCommerceMessage(msg.text);
                                                if (parsedCommerce) {
                                                    if (parsedCommerce.type === 'product') {
                                                        return (
                                                            <div className="w-[230px] sm:w-[250px] rounded-xl overflow-hidden bg-card/95 border border-black/10 dark:border-white/10 shadow-xs text-left">
                                                                {parsedCommerce.imageUrl ? (
                                                                    <div className="relative h-28 w-full overflow-hidden bg-muted">
                                                                        <img
                                                                            src={parsedCommerce.imageUrl}
                                                                            alt={parsedCommerce.title}
                                                                            className="w-full h-full object-cover"
                                                                        />
                                                                        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-xs text-white text-[9px] font-bold flex items-center gap-1">
                                                                            <ShoppingBag className="size-2.5 text-[#47b672]" />
                                                                            <span>WhatsApp Product</span>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className="h-20 w-full bg-[#47b672]/10 flex items-center justify-center text-[#47b672]">
                                                                        <ShoppingBag className="size-6" />
                                                                    </div>
                                                                )}
                                                                <div className="p-2.5 space-y-1.5">
                                                                    <div className="flex items-start justify-between gap-1.5">
                                                                        <h4 className="font-bold text-xs text-foreground line-clamp-1">{parsedCommerce.title}</h4>
                                                                        <span className="font-extrabold text-xs text-[#28804c] dark:text-[#52c480] shrink-0">
                                                                            ₹{parsedCommerce.price}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-border/50">
                                                                        <span className="font-mono text-[9px]">SKU: {parsedCommerce.sku}</span>
                                                                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5 text-[10px]">
                                                                            <Check className="size-3" /> In Catalog
                                                                        </span>
                                                                    </div>
                                                                    <div className="pt-1">
                                                                        <div className="w-full py-1 px-2.5 rounded-lg bg-[#47b672]/15 text-[#28804c] dark:text-[#52c480] text-center font-bold text-[10px] flex items-center justify-center gap-1.5">
                                                                            <Eye className="size-3" />
                                                                            <span>View on WhatsApp</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    }

                                                    if (parsedCommerce.type === 'catalog') {
                                                        return (
                                                            <div className="w-[230px] sm:w-[250px] rounded-xl overflow-hidden bg-card/95 border border-black/10 dark:border-white/10 shadow-xs p-2.5 space-y-2 text-left">
                                                                <div className="flex items-center gap-2 pb-1.5 border-b border-border/60">
                                                                    <div className="size-7 rounded-lg bg-[#47b672]/15 text-[#47b672] flex items-center justify-center shrink-0">
                                                                        <Store className="size-3.5" />
                                                                    </div>
                                                                    <div className="min-w-0 flex-1">
                                                                        <h4 className="font-bold text-xs text-foreground truncate">{parsedCommerce.title}</h4>
                                                                        <p className="text-[9px] text-muted-foreground">Interactive Meta Catalog</p>
                                                                    </div>
                                                                </div>
                                                                <p className="text-[11px] text-foreground/90 leading-relaxed">{parsedCommerce.note}</p>
                                                                <div className="w-full py-1 px-2.5 rounded-lg bg-[#47b672] text-white text-center font-bold text-[10px] flex items-center justify-center gap-1.5 shadow-2xs">
                                                                    <ShoppingBag className="size-3" />
                                                                    <span>View Catalog on WhatsApp</span>
                                                                </div>
                                                            </div>
                                                        );
                                                    }
                                                }

                                                return msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>;
                                            })()}
                                            {msg.status === 'failed' && (
                                                <div className="flex flex-col gap-0.5 mt-1.5 text-[11px] text-destructive bg-destructive/10 px-2.5 py-1.5 rounded-md border border-destructive/20 font-medium">
                                                    <span className="leading-tight font-semibold">Failed to send</span>
                                                    {msg.failureReason && (
                                                        <span className="text-[10px] font-normal text-destructive/90 leading-snug">
                                                            {msg.failureReason}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            <div className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground mt-1">
                                                <span>{msg.time}</span>
                                                {msg.sender !== 'contact' && (
                                                    <span
                                                        className="inline-flex items-center ml-0.5"
                                                        title={
                                                            msg.status === 'read' || (msg.status as string) === 'seen'
                                                                ? 'Read (Seen)'
                                                                : msg.status === 'delivered'
                                                                    ? 'Delivered'
                                                                    : msg.status === 'failed'
                                                                        ? undefined
                                                                        : msg.status === 'pending' || (msg.status as string) === 'queued' ? 'Sending…' : 'Sent'
                                                        }
                                                    >
                                                        {msg.status === 'read' || (msg.status as string) === 'seen' ? (
                                                            <CheckCheck className="size-3.5 text-[#53bdeb] stroke-[2.5]" />
                                                        ) : msg.status === 'delivered' ? (
                                                            <CheckCheck className="size-3.5 text-muted-foreground/75 stroke-[2]" />
                                                        ) : msg.status === 'failed' ? (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <button type="button" className="cursor-help rounded-sm text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive" aria-label={`Failed to send: ${msg.failureReason || 'Meta did not provide an error reason.'}`}>
                                                                        <AlertCircle className="size-4" />
                                                                    </button>
                                                                </TooltipTrigger>
                                                                <TooltipContent side="top" className="max-w-[min(20rem,80vw)] whitespace-pre-wrap break-words">
                                                                    {msg.failureReason || 'Meta did not provide an error reason.'}
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        ) : msg.status === 'pending' || (msg.status as string) === 'queued' ? (
                                                            <span className="inline-flex items-center gap-1"><Clock className="size-3.5 animate-pulse" />Sending…</span>
                                                        ) : (
                                                            <Check className="size-3.5 text-muted-foreground/75 stroke-[2]" />
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {msg.sender === 'bot' && (
                                            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 text-[10px] font-medium text-purple-600 dark:text-purple-400">
                                                {msg.replySource === 'ai_agent' ? (
                                                    <>
                                                        <Sparkles className="size-2.5" />
                                                        <span>AI Agent</span>
                                                    </>
                                                ) : msg.replySource === 'bot_flow' ? (
                                                    <>
                                                        <Bot className="size-2.5" />
                                                        <span>Bot Flow</span>
                                                    </>
                                                ) : msg.replySource === 'auto_responder' ? (
                                                    <>
                                                        <Bot className="size-2.5" />
                                                        <span>Auto Responder</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Bot className="size-2.5" />
                                                        <span>Auto-Bot</span>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <div ref={messagesEndRef} className="h-0 w-full" />
                            </div>

                            {/* Hidden File Input Pickers */}
                            <input
                                type="file"
                                ref={imageInputRef}
                                accept="image/*,video/*"
                                className="hidden"
                                onChange={handleImageSelected}
                            />
                            <input
                                type="file"
                                ref={documentInputRef}
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
                                className="hidden"
                                onChange={handleDocumentSelected}
                            />

                            {/* Message Reply Input Box with Interactive Popovers */}
                            <form onSubmit={handleSendReply} className="relative p-3 border-t border-border/80 bg-card shrink-0">
                                {/* 1. Attached File Preview Chip */}
                                {attachedFile && (
                                    <div className="mb-2 flex items-center justify-between px-3 py-1.5 rounded-xl bg-muted/60 border border-border/70 text-xs">
                                        <div className="flex items-center gap-2.5 truncate">
                                            {attachedFile.type === 'image' && attachedFile.url ? (
                                                <img
                                                    src={attachedFile.url}
                                                    alt="preview"
                                                    className="size-8 rounded-lg object-cover border border-border shrink-0"
                                                />
                                            ) : (
                                                <div className="size-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                                                    <FileText className="size-4" />
                                                </div>
                                            )}
                                            <div className="truncate">
                                                <p className="font-semibold text-foreground truncate">{attachedFile.name}</p>
                                                <p className="text-[10px] text-muted-foreground">{attachedFile.size} • Ready to send</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAttachedFile(null)}
                                            className="size-6 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                            title="Remove attachment"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    </div>
                                )}

                                {/* 2. Interactive Emoji Picker Popover */}
                                {showEmojiPicker && (
                                    <div className="absolute bottom-16 left-2 right-2 sm:right-auto sm:left-3 z-50 max-w-[calc(100vw-1rem)] sm:w-80 rounded-2xl border border-border bg-card p-3 shadow-2xl animate-in fade-in slide-in-from-bottom-2 space-y-2">
                                        <div className="flex items-center justify-between border-b border-border/70 pb-2">
                                            <span className="text-xs font-bold text-foreground">Select Emoji</span>
                                            <button
                                                type="button"
                                                onClick={() => setShowEmojiPicker(false)}
                                                className="size-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted text-xs"
                                            >
                                                ✕
                                            </button>
                                        </div>

                                        {/* Category Tabs */}
                                        <div className="flex items-center gap-1 border-b border-border/50 pb-1.5 text-xs">
                                            {EMOJI_GROUPS.map((grp, idx) => (
                                                <button
                                                    key={grp.name}
                                                    type="button"
                                                    onClick={() => setSelectedEmojiGroup(idx)}
                                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${selectedEmojiGroup === idx
                                                            ? 'bg-[#47b672]/15 text-[#28804c] dark:text-[#52c480]'
                                                            : 'text-muted-foreground hover:text-foreground'
                                                        }`}
                                                >
                                                    {grp.name}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Emoji Grid */}
                                        <div className="grid grid-cols-6 sm:grid-cols-7 gap-1 p-1 max-h-48 overflow-y-auto">
                                            {EMOJI_GROUPS[selectedEmojiGroup].emojis.map((emoji) => (
                                                <button
                                                    key={emoji}
                                                    type="button"
                                                    onClick={() => handleInsertEmoji(emoji)}
                                                    className="size-9 rounded-lg flex items-center justify-center text-xl hover:bg-muted transition-transform hover:scale-125"
                                                >
                                                    {emoji}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* 3. Interactive Attachment Menu Popover */}
                                {showAttachmentMenu && (
                                    <div className="absolute bottom-16 left-2 sm:left-10 z-50 w-[calc(100vw-2rem)] max-w-xs rounded-2xl border border-border bg-card p-2 shadow-2xl animate-in fade-in slide-in-from-bottom-2 space-y-1">
                                        <div className="flex items-center justify-between px-2 py-1 text-xs font-bold text-foreground border-b border-border/70 mb-1">
                                            <span>Attach Content</span>
                                            <button
                                                type="button"
                                                onClick={() => setShowAttachmentMenu(false)}
                                                className="size-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted text-xs"
                                            >
                                                ✕
                                            </button>
                                        </div>

                                        {/* Option: Photos & Videos */}
                                        <button
                                            type="button"
                                            onClick={() => imageInputRef.current?.click()}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-muted/70 text-left transition-colors"
                                        >
                                            <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                                <ImageIcon className="size-4" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-semibold text-foreground">Photos & Media</p>
                                                <p className="text-[10px] text-muted-foreground">PNG, JPG, MP4, WebP</p>
                                            </div>
                                        </button>

                                        {/* Option: Document / PDF */}
                                        <button
                                            type="button"
                                            onClick={() => documentInputRef.current?.click()}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-muted/70 text-left transition-colors"
                                        >
                                            <div className="size-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                                                <FileText className="size-4" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-semibold text-foreground">Document & PDF</p>
                                                <p className="text-[10px] text-muted-foreground">PDF, DOC, XLS, ZIP</p>
                                            </div>
                                        </button>

                                        {/* Option: Official WhatsApp Template */}
                                        <button
                                            type="button"
                                            onClick={() => {

                                                setShowDirectTemplateModal(true);
                                                setShowAttachmentMenu(false);
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-emerald-500/10 text-left transition-colors border border-emerald-500/25 bg-emerald-500/5"
                                        >
                                            <div className="size-8 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                                <Sparkles className="size-4" />
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                                    WhatsApp Template
                                                    <span className="text-[9px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.2 rounded font-semibold">Official</span>
                                                </p>
                                                <p className="text-[10px] text-muted-foreground">App Launch, Invoice, Reminder, Payment</p>
                                            </div>
                                        </button>

                                        {/* Option: Canned Quick Responses */}
                                        <button
                                            type="button"
                                            onClick={() => setShowQuickReplies(!showQuickReplies)}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-muted/70 text-left transition-colors"
                                        >
                                            <div className="size-8 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
                                                <Zap className="size-4" />
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-xs font-semibold text-foreground">Quick Responses</p>
                                                <p className="text-[10px] text-muted-foreground">Frequently used replies</p>
                                            </div>
                                            <ChevronRight className="size-3.5 text-muted-foreground" />
                                        </button>

                                        {/* Quick Replies Submenu */}
                                        {showQuickReplies && (
                                            <div className="p-1 space-y-1 bg-muted/40 rounded-xl border border-border/60 mt-1 max-h-40 overflow-y-auto">
                                                {CANNED_RESPONSES.map((cr) => (
                                                    <button
                                                        key={cr.title}
                                                        type="button"
                                                        onClick={() => handleSelectCanned(cr.text)}
                                                        className="w-full p-2 text-left rounded-lg hover:bg-card text-xs transition-colors space-y-0.5 border border-transparent hover:border-border/60"
                                                    >
                                                        <p className="font-semibold text-[11px] text-foreground">{cr.title}</p>
                                                        <p className="text-[10px] text-muted-foreground truncate">{cr.text}</p>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* 24h Window Closed Warning Banner */}
                                {selectedThread.windowRemaining === 'Closed' && (
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 mb-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-700 dark:text-amber-300">
                                        <span className="flex items-start sm:items-center gap-1.5 font-medium leading-tight min-w-0">
                                            <AlertCircle className="size-3.5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                                            <span>24h customer window is closed. Custom text messages cannot be sent. Re-open chat with an approved Meta Template.</span>
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => {
                                                setShowDirectTemplateModal(true);
                                            }}
                                            className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1 px-3 shrink-0 font-semibold w-full sm:w-auto cursor-pointer justify-center"
                                        >
                                            <Sparkles className="size-3" />
                                            <span>Send Template</span>
                                        </Button>
                                    </div>
                                )}

                                {/* Main Input Row */}
                                <div className="flex items-center gap-1 sm:gap-2">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setShowEmojiPicker(!showEmojiPicker);
                                            setShowAttachmentMenu(false);
                                        }}
                                        className={`size-7.5 sm:size-8 p-0 shrink-0 transition-colors ${showEmojiPicker
                                                ? 'bg-[#47b672]/20 text-[#28804c] dark:text-[#52c480]'
                                                : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        title="Insert emoji"
                                    >
                                        <Smile className="size-4" />
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setShowAttachmentMenu(!showAttachmentMenu);
                                            setShowEmojiPicker(false);
                                        }}
                                        className={`size-7.5 sm:size-8 p-0 shrink-0 transition-colors ${showAttachmentMenu
                                                ? 'bg-[#47b672]/20 text-[#28804c] dark:text-[#52c480]'
                                                : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        title="Attach document, photo, or quick response"
                                    >
                                        <Paperclip className="size-4" />
                                    </Button>

                                    {/* Direct Send Template Button */}
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setShowDirectTemplateModal(true);
                                            setShowAttachmentMenu(false);
                                            setShowEmojiPicker(false);
                                        }}
                                        className="size-7.5 sm:size-8 p-0 shrink-0 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-500/10 transition-colors"
                                        title="Send Approved WhatsApp Template directly"
                                    >
                                        <Sparkles className="size-4" />
                                    </Button>

                                    <input
                                        ref={replyInputRef}
                                        type="text"
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        placeholder={`Type a reply...`}
                                        className="min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-[#47b672]"
                                    />
                                    <Button
                                        type="submit"
                                        size="sm"
                                        className="bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold gap-1 px-3 sm:px-4 shrink-0 shadow-sm rounded-lg"
                                    >
                                        <Send className="size-3.5" />
                                        <span className="hidden sm:inline">Send</span>
                                    </Button>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setReplyText('Here is our price list and package details: ')}
                                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                                    >
                                        Share price list
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setReplyText('Would you like to book a quick call? Let us know your preferred time.')}
                                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                                    >
                                        Book a call
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setReplyText('Hi! Thanks for reaching out. How can we help you today?')}
                                        className="rounded-lg border border-purple-200 dark:border-purple-800/50 bg-purple-50 dark:bg-purple-950/30 px-2.5 py-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors"
                                    >
                                        ✦ Draft reply with AI
                                    </button>
                                </div>
                            </form>
                        </div>
                    ) : (
                        /* Exact Empty State from Xobito Screenshot */
                        <div className="flex flex-col items-center justify-center h-full p-8 text-center select-none">
                            {/* Graphic Illustration Matching Screenshot */}
                            <div className="relative mb-6">
                                <div className="size-48 rounded-3xl bg-card border border-border/70 p-5 shadow-sm flex flex-col justify-center space-y-3">
                                    <div className="flex items-center gap-2">
                                        <div className="size-7 rounded-lg bg-[#47b672]/15 flex items-center justify-center text-[#47b672]">
                                            <MessageSquare className="size-4" />
                                        </div>
                                        <div className="h-2.5 w-24 rounded-full bg-muted"></div>
                                        <div className="size-2 rounded-full bg-[#47b672] ml-auto"></div>
                                    </div>
                                    <div className="h-7 w-36 rounded-lg bg-muted/60 self-start"></div>
                                    <div className="h-7 w-40 rounded-lg bg-[#47b672] self-end flex items-center justify-end px-2">
                                        <CheckCheck className="size-3 text-white/80" />
                                    </div>
                                    <div className="flex items-center gap-1 self-start bg-muted/70 rounded-full px-2 py-1">
                                        <span className="size-1 rounded-full bg-muted-foreground animate-pulse"></span>
                                        <span className="size-1 rounded-full bg-muted-foreground animate-pulse delay-100"></span>
                                        <span className="size-1 rounded-full bg-muted-foreground animate-pulse delay-200"></span>
                                    </div>
                                </div>
                                <div className="absolute -top-2 -right-2 size-8 rounded-full bg-card border border-border shadow-xs flex items-center justify-center text-[#47b672]">
                                    <MessageSquare className="size-4" />
                                </div>
                                <div className="absolute -bottom-2 -left-2 size-8 rounded-full bg-card border border-border shadow-xs flex items-center justify-center text-amber-500">
                                    <Sparkles className="size-4" />
                                </div>
                            </div>

                            <h3 className="text-base font-bold text-foreground">
                                Select a conversation
                            </h3>
                            <p className="text-xs text-muted-foreground max-w-sm mt-1.5 leading-relaxed">
                                Choose a conversation from the list to view the thread, reply, and see the full contact context.
                            </p>
                        </div>
                    )}
                </div>

                {/* Right CRM Context Panel */}
                {selectedThread && (
                    <div className="hidden lg:flex w-64 xl:w-72 shrink-0 flex-col border-l border-border/80 bg-card p-4 space-y-5 overflow-y-auto">
                        {/* LEAD STAGE */}
                        <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Lead stage</p>
                            <div className="grid grid-cols-2 gap-1.5">
                                {['New', 'Qualified', 'Proposal sent', 'Deal won'].map((stage) => {
                                    const currentStage = (selectedThread as any).stage || 'New';
                                    const isActive = currentStage.toLowerCase() === stage.toLowerCase();
                                    return (
                                        <button
                                            key={stage}
                                            type="button"
                                            className={`rounded-lg border px-2.5 py-2 text-xs font-semibold text-center transition-colors ${
                                                isActive
                                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                                    : 'bg-background text-foreground border-border hover:bg-muted'
                                            }`}
                                        >
                                            {stage === 'New' ? 'New lead' : stage}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* DEAL VALUE */}
                        <div className="space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Deal value</p>
                            <p className="text-2xl font-extrabold tracking-tight text-foreground">
                                {(selectedThread as any).dealValue ? `₹${Number((selectedThread as any).dealValue).toLocaleString('en-IN')}` : '₹0'}
                            </p>
                            <p className="text-[11px] text-muted-foreground">Pipeline deal value</p>
                        </div>

                        {/* TAGS */}
                        <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Tags</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {((selectedThread as any).tags?.length
                                    ? (selectedThread as any).tags
                                    : [(selectedThread as any).label || 'Prospect']
                                ).map((tag: string) => (
                                    <span
                                        key={tag}
                                        className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400"
                                    >
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* CONTACT */}
                        <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Contact</p>
                            <div className="space-y-2 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Phone</span>
                                    <span className="font-semibold text-foreground">{selectedThread.phone}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Channel</span>
                                    <span className="font-semibold text-foreground">{(selectedThread as any).channel || 'WhatsApp'}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Status</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 capitalize">
                                        {selectedThread.status || 'open'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Start New Conversation Modal */}
            {showNewChatDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in-50">
                    <div role="dialog" aria-modal="true" aria-labelledby="new-chat-title" className="flex max-h-[calc(100dvh-2.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xl">
                        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/80 px-4 py-3 sm:px-5">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#47b672]/15 text-[#47b672]">
                                    <Plus className="size-4" />
                                </div>
                                <div>
                                    <h3 id="new-chat-title" className="text-sm font-bold text-foreground">Start New WhatsApp Conversation</h3>
                                    <p className="text-[11px] text-muted-foreground">Select recipient details and choose a template or message</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close new chat"
                                onClick={() => setShowNewChatDialog(false)}
                                className="size-7 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                        <form onSubmit={handleStartNewChat} className="flex min-h-0 flex-1 flex-col overflow-hidden">
                            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
                                {newChatStatus && (
                                    <div role="status" className={`mb-3.5 rounded-lg border p-2.5 text-xs ${newChatStatus.success
                                        ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        : 'border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-300'}`}>
                                        {newChatStatus.message}
                                    </div>
                                )}
                                <div className="grid min-w-0 gap-4 sm:gap-5 md:grid-cols-2">
                                    <div className="min-w-0 space-y-3.5">
                                        {channels.length > 1 && (
                                            <div className="space-y-1">
                                                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                                    <Phone className="size-3 text-muted-foreground" />
                                                    Send From WhatsApp Number *
                                                </label>
                                                <select
                                                    value={newChatChannelId}
                                                    onChange={(e) => setNewChatChannelId(e.target.value)}
                                                    className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                                >
                                                    {channels.map((ch: any) => (
                                                        <option key={ch.id} value={ch.id}>
                                                            {ch.name} ({ch.phone_number || ch.phone_number_id}) {ch.is_default ? '★ Default' : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}

                                        <div className="space-y-1">
                                            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                                                <span>Recipient Mobile Number *</span>
                                                <span className="text-[10px] text-muted-foreground font-normal">Include country code</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={newChatPhone}
                                                onChange={(e) => setNewChatPhone(e.target.value)}
                                                placeholder="e.g. 919898096798"
                                                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-mono placeholder:text-muted-foreground/60 placeholder:font-sans focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                                                <span>Contact Name (Optional)</span>
                                                <span className="text-[10px] text-muted-foreground font-normal">For address book</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={newChatName}
                                                onChange={(e) => setNewChatName(e.target.value)}
                                                placeholder="e.g. Rahul Patel"
                                                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                            />
                                        </div>

                                        {/* Message Type Toggle */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-semibold text-foreground">Message Type</label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setNewChatMsgType('template')}
                                                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                        newChatMsgType === 'template'
                                                            ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500 shadow-2xs'
                                                            : 'border-border bg-background hover:bg-muted/40'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                                        <Zap className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                        <span>Meta Template</span>
                                                    </div>
                                                    <p className="text-[10px] text-muted-foreground mt-1 leading-snug">
                                                        Initiates new chat with official template
                                                    </p>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setNewChatMsgType('text')}
                                                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                        newChatMsgType === 'text'
                                                            ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500 shadow-2xs'
                                                            : 'border-border bg-background hover:bg-muted/40'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                                        <MessageSquare className="size-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                        <span>Custom Text</span>
                                                    </div>
                                                    <p className="text-[10px] text-muted-foreground mt-1 leading-snug">
                                                        For contacts active in 24h window
                                                    </p>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Consent Confirmation */}
                                        <label className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/30 p-2.5 text-xs leading-relaxed cursor-pointer select-none hover:bg-muted/50 transition-colors">
                                            <input
                                                type="checkbox"
                                                required
                                                checked={consentConfirmed}
                                                onChange={event => setConsentConfirmed(event.target.checked)}
                                                className="mt-0.5 size-3.5 rounded border-border text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                                            />
                                            <span className="text-[11px] text-muted-foreground leading-normal">
                                                I confirm this contact gave consent to receive WhatsApp messages.
                                            </span>
                                        </label>
                                    </div>

                                    {/* Right Column: Template Fields / Custom Text Area */}
                                    <div className="min-w-0">
                                        {newChatMsgType === 'template' ? (
                                            <div className="min-w-0 space-y-3 rounded-xl border border-border/80 bg-muted/20 p-3 sm:p-3.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <label className="text-xs font-semibold text-foreground">
                                                        Select Meta Approved Template *
                                                    </label>
                                                    {metaTemplates.length > 0 && (
                                                        <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-emerald-500/10 text-emerald-600">
                                                            {metaTemplates.length} available
                                                        </span>
                                                    )}
                                                </div>

                                                {metaTemplates.length > 0 ? (
                                                    <>
                                                        <select
                                                            value={newChatTemplateKey}
                                                            onChange={(e) => {
                                                                setNewChatTemplateKey(e.target.value);
                                                                setNewValues({ parameters: [] });
                                                                setNewHeaderFile(null);
                                                            }}
                                                            className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
                                                        >
                                                            {metaTemplates.map((tpl: any) => {
                                                                const key = `${tpl.name}__${tpl.language || 'en'}`;
                                                                return (
                                                                    <option key={key} value={key}>
                                                                        {tpl.name} ({tpl.language?.toUpperCase() || 'EN'}) · {templateMediaFormat(tpl) ? `${templateMediaFormat(tpl).toLowerCase()} header` : 'No header'}
                                                                    </option>
                                                                );
                                                            })}
                                                        </select>
                                                        <p className="text-[10px] text-muted-foreground">
                                                            Pre-approved templates deliver directly to the contact to initiate the conversation window.
                                                        </p>
                                                        <TemplateFields
                                                            template={selectedNewChatTemplate}
                                                            value={newValues}
                                                            onChange={setNewValues}
                                                            mediaFile={newHeaderFile}
                                                            onMediaFileChange={setNewHeaderFile}
                                                            showContent
                                                            layout="stacked"
                                                        />
                                                    </>
                                                ) : (
                                                    <div className="p-4 rounded-xl border border-dashed border-border/80 bg-background text-center space-y-2.5 my-1">
                                                        <div className="size-9 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                                                            <AlertCircle className="size-4.5" />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-xs font-bold text-foreground">No Approved Templates Synced</h4>
                                                            <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                                                                Your connected number does not have any approved templates synced yet. You can sync templates or switch to Custom Text.
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-col gap-1.5 pt-1">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => setNewChatMsgType('text')}
                                                                className="h-7.5 text-xs font-semibold gap-1.5 w-full cursor-pointer hover:bg-muted"
                                                            >
                                                                <MessageSquare className="size-3 text-primary" />
                                                                Switch to Custom Text Message
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                asChild
                                                                variant="ghost"
                                                                className="h-7 text-xs text-primary gap-1 w-full hover:bg-primary/10"
                                                            >
                                                                <Link href="/templates">
                                                                    Open Templates Management ↗
                                                                </Link>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3 sm:p-3.5">
                                                <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                                                    <span>Custom Message Text *</span>
                                                    <span className="text-[10px] text-muted-foreground font-normal">Active 24h Window Required</span>
                                                </label>
                                                <textarea
                                                    required
                                                    rows={7}
                                                    value={newChatMessage}
                                                    onChange={(e) => setNewChatMessage(e.target.value)}
                                                    placeholder="Type your WhatsApp message here..."
                                                    className="w-full rounded-lg border border-input bg-background p-2.5 text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                                />
                                                <div className="p-2.5 bg-blue-500/10 rounded-lg border border-blue-500/20 text-[11px] text-blue-800 dark:text-blue-300 flex items-start gap-2 leading-relaxed">
                                                    <Info className="size-3.5 text-blue-600 shrink-0 mt-0.5" />
                                                    <span>
                                                        <strong>Meta Policy Notice:</strong> Freeform messages only deliver if the customer has sent a message to your number within the last 24 hours. For cold/new outreach, please use an Approved Template.
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="flex shrink-0 items-center justify-between border-t border-border/80 bg-muted/20 px-4 py-3 sm:px-5">
                                <div className="text-[11px] text-muted-foreground hidden sm:flex items-center gap-1.5">
                                    <span className="size-2 rounded-full bg-emerald-500" />
                                    <span>Sending via <strong>{channels.find((c: any) => c.id === newChatChannelId)?.name || 'Default WhatsApp'}</strong></span>
                                </div>
                                <div className="flex items-center gap-2 ml-auto">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setShowNewChatDialog(false)}
                                        className="h-8 text-xs rounded-lg cursor-pointer"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={isStartingChat}
                                        className="gap-1.5 bg-[#47b672] hover:bg-[#349c5e] text-white text-xs font-semibold h-8 px-4 rounded-lg shadow-2xs cursor-pointer"
                                    >
                                        <Send className="size-3" />
                                        {isStartingChat ? 'Sending & Opening...' : 'Start Chat & Send'}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Contact & Conversation Modal - Fully Responsive & Explanatory */}
            {showEditContactDialog && selectedThread && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in-50">
                    <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between border-b border-border/80 px-5 py-3.5 bg-card shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="size-8 rounded-lg bg-[#47b672]/15 flex items-center justify-center text-[#47b672]">
                                    <Pencil className="size-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-foreground">Edit Contact & Pipeline</h3>
                                    <p className="text-[11px] text-muted-foreground">Manage customer details, conversation status & sales stage</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowEditContactDialog(false)}
                                className="size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted text-sm transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Modal Scrollable Body */}
                        <div className="flex-1 overflow-y-auto p-5 space-y-4">
                            {saveNotice && (
                                <div className={`p-2.5 rounded-lg text-xs font-medium ${saveNotice.includes('successfully') || saveNotice.includes('Updated')
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                                        : 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/20'
                                    }`}>
                                    {saveNotice}
                                </div>
                            )}

                            {/* Informational Guidance Box */}
                            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-xs space-y-1.5">
                                <div className="flex items-center gap-1.5 font-bold text-blue-700 dark:text-blue-300 text-[11px]">
                                    <Info className="size-3.5" />
                                    <span>Understanding Status vs Pipeline Stage:</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-muted-foreground leading-relaxed pt-1">
                                    <div className="bg-card/70 p-2 rounded-lg border border-border/50">
                                        <strong className="text-foreground block mb-0.5">🟢 Conversation Status (Support)</strong>
                                        ચેટ ચાલુ છે કે પૂરી થઈ ગઈ? <strong>Open</strong> = એજન્ટે જવાબ આપવાનો બાકી છે. <strong>Resolved</strong> = કસ્ટમરનો પ્રશ્ન સોલ્વ થઈ ગયો અને ચેટ આર્કાઇવ થશે.
                                    </div>
                                    <div className="bg-card/70 p-2 rounded-lg border border-border/50">
                                        <strong className="text-foreground block mb-0.5">🎯 Pipeline Stage (Sales CRM)</strong>
                                        ગ્રાહક ખરીદીના કયા તબક્કે છે? <strong>New Lead</strong> → <strong>Qualified</strong> → <strong>Proposal</strong> → <strong>Won (ડીલ પાકી)</strong> કે <strong>Lost</strong>.
                                    </div>
                                </div>
                            </div>

                            <form id="edit-contact-form" onSubmit={handleSaveContact} className="space-y-4">
                                {/* Contact Name */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground">
                                        Contact / Customer Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={editContactName}
                                        onChange={(e) => setEditContactName(e.target.value)}
                                        placeholder="Enter customer name (e.g. Tanvi Malaviya)..."
                                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-[#47b672]/30 focus:border-[#47b672]"
                                    />
                                    <p className="text-[10px] text-muted-foreground">This name is shown across your shared team inbox and CRM directory.</p>
                                </div>

                                {/* Phone number (read-only) */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground">WhatsApp Mobile Number</label>
                                    <div className="flex items-center justify-between rounded-lg border border-input bg-muted/40 px-3 py-2 text-xs font-mono text-muted-foreground">
                                        <span className="font-semibold text-foreground">{selectedThread.phone}</span>
                                        <span className="text-[10px] text-[#28804c] font-sans font-semibold bg-[#47b672]/15 px-2 py-0.5 rounded">
                                            WhatsApp
                                        </span>
                                    </div>
                                </div>

                                {/* Conversation Status Selector */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground">
                                        Conversation Status (Inbox Queue)
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setEditContactStatus('open')}
                                            className={`p-2.5 rounded-xl border text-left transition-all text-xs flex flex-col gap-0.5 ${editContactStatus === 'open'
                                                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                                                    : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                                                }`}
                                        >
                                            <div className="font-bold flex items-center gap-1.5">
                                                <span className="size-2 rounded-full bg-emerald-500"></span>
                                                Open (Active)
                                            </div>
                                            <span className="text-[10px] opacity-80">Needs agent reply / in-progress</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEditContactStatus('resolved')}
                                            className={`p-2.5 rounded-xl border text-left transition-all text-xs flex flex-col gap-0.5 ${editContactStatus === 'resolved'
                                                    ? 'border-muted-foreground bg-muted text-foreground ring-2 ring-muted-foreground/20'
                                                    : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                                                }`}
                                        >
                                            <div className="font-bold flex items-center gap-1.5">
                                                <span className="size-2 rounded-full bg-muted-foreground"></span>
                                                Resolved (Closed)
                                            </div>
                                            <span className="text-[10px] opacity-80">Query answered / archive chat</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Pipeline Stage Selector */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground">
                                        Pipeline Stage (CRM Deal Funnel)
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                        {(['New', 'Interested', 'Qualified', 'Proposal', 'Won', 'Lost'] as const).map((stage) => {
                                            const cfg = STAGE_CONFIG[stage];
                                            const isSelected = editContactStage === stage;
                                            return (
                                                <button
                                                    key={stage}
                                                    type="button"
                                                    onClick={() => setEditContactStage(stage)}
                                                    className={`p-2 rounded-xl border text-left transition-all text-xs flex flex-col gap-0.5 ${isSelected
                                                            ? 'border-[#47b672] bg-[#47b672]/10 text-foreground ring-2 ring-[#47b672]/20 font-bold'
                                                            : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                                                        }`}
                                                >
                                                    <span className="flex items-center gap-1 text-[11px]">
                                                        <span>{cfg.icon}</span>
                                                        <span className="truncate">{cfg.label}</span>
                                                    </span>
                                                    <span className="text-[9px] text-muted-foreground truncate">{cfg.desc}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <label className="block text-xs">Assigned agent<select className="block w-full rounded border bg-background p-2" value={selectedThread?.assignedUserId ?? ''} onChange={async e => { if (!selectedThread) return; try { const userId = e.target.value ? Number(e.target.value) : null; await api(`/inbox/conversations/${selectedThread.id}/assign`, 'POST', { assigned_user_id: userId, resume_bot: userId === null }); setSelectedThread({ ...selectedThread, assignedUserId: userId }); setSaveNotice('Assignment saved.'); } catch (error) { setSaveNotice((error as Error).message); } }}><option value="">Unassigned / resume automation</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>{/* Customer Tag / Label */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-foreground">Customer Label / Tag</label>
                                    <select
                                        value={editContactLabel}
                                        onChange={(e) => setEditContactLabel(e.target.value as any)}
                                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-[#47b672]/30 focus:border-[#47b672]"
                                    >
                                        <option value="Prospect">🏷️ Prospect (Potential Buyer)</option>
                                        <option value="Applicant">📋 Applicant (Applied for course/service)</option>
                                        <option value="Enrolled">🎓 Enrolled Customer (Existing paid client)</option>
                                    </select>
                                </div>
                            </form>
                        </div>

                        {/* Sticky Modal Action Footer - Always visible on any screen */}
                        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border/80 bg-muted/40 shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowEditContactDialog(false)}
                                className="text-xs h-8 px-4"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                form="edit-contact-form"
                                size="sm"
                                disabled={isSavingContact}
                                className="bg-[#47b672] text-white hover:bg-[#349c5e] text-xs font-semibold gap-1.5 px-5 h-8 shadow-xs"
                            >
                                <CheckCircle2 className="size-3.5" />
                                {isSavingContact ? 'Saving Changes...' : 'Save Changes'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Direct Send WhatsApp Template Modal */}
            {showDirectTemplateModal && selectedThread && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in-50">
                    <form onSubmit={(event) => { event.preventDefault(); void handleSendDirectTemplate(); }} className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-border/80 px-5 py-3.5 bg-card shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="size-8 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                    <Sparkles className="size-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                        Send Official WhatsApp Template
                                        <span className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold px-2 py-0.5 rounded-full">
                                            Meta Approved
                                        </span>
                                    </h3>
                                    <p className="text-[11px] text-muted-foreground">
                                        Directly send pre-approved broadcast or utility template to <strong className="text-foreground">{selectedThread.contactName}</strong> ({selectedThread.phone})
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDirectTemplateModal(false)}
                                className="size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted text-sm transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-5 space-y-4">
                            {directTemplateStatus && (
                                <div
                                    className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                                        directTemplateStatus.success
                                            ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25'
                                            : 'bg-red-500/10 text-red-800 dark:text-red-300 border border-red-500/25'
                                    }`}
                                >
                                    {directTemplateStatus.success ? (
                                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                                    ) : (
                                        <AlertCircle className="size-4 shrink-0 text-red-500" />
                                    )}
                                    <span>{directTemplateStatus.message}</span>
                                </div>
                            )}

                            {/* Informational Guidance */}
                            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs flex items-start gap-2.5">
                                <span className="text-base leading-none">⚡</span>
                                <div className="space-y-0.5 text-[11px] text-muted-foreground">
                                    <p className="font-bold text-foreground">
                                        Direct WhatsApp Template Delivery:
                                    </p>
                                    <p>
                                        Pre-approved Meta templates bypass the 24-hour customer window and deliver directly to the customer's phone with rich media (videos, headers) and interactive buttons.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {/* Template Selection & Configuration */}
                                <div className="space-y-3.5">
                                    {/* Template Selection */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                                            <span>Select Template</span>
                                            <span className="text-[10px] text-muted-foreground font-normal">
                                                {directTemplates.length} available
                                            </span>
                                        </label>
                                        <select
                                            value={(selectedDirectTemplate?.name || '') + '__' + (selectedDirectTemplate?.language || '')}
                                            onChange={(e) => {
                                                const [tplName, tplLang] = e.target.value.split('__');
                                                const match = directTemplates.find((t: any) => t.name === tplName && (t.language || '') === tplLang);
                                                if (match) {
                                                    setSelectedDirectTemplate(match);
                                                    setDirectValues({ parameters: [] }); setDirectHeaderFile(null);
                                                    setDirectTemplateStatus(null);
                                                }
                                            }}
                                            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-[#47b672]/30 focus:border-[#47b672]"
                                        >
                                            {directTemplates.length > 0 ? (
                                                directTemplates.map((tpl: any) => (
                                                    <option key={tpl.name + '__' + tpl.language} value={tpl.name + '__' + tpl.language}>
                                                        {tpl.name} ({tpl.language?.toUpperCase() || 'GU'}) · {templateMediaFormat(tpl) ? `${templateMediaFormat(tpl).toLowerCase()} header` : 'No header'}
                                                    </option>
                                                ))
                                            ) : (
                                                <option value="">No approved templates available</option>
                                            )}
                                        </select>
                                    </div>

                                    {/* Template Meta Badges */}
                                    {selectedDirectTemplate && (
                                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                                            <span className="px-2 py-0.5 rounded-md bg-muted text-foreground font-semibold border border-border/60">
                                                Language: {selectedDirectTemplate.language?.toUpperCase() || 'GU'}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold border border-blue-500/20">
                                                Category: {selectedDirectTemplate.category || 'MARKETING'}
                                            </span>
                                            {selectedDirectTemplate.headerFormat === 'VIDEO' && (
                                                <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-700 dark:text-purple-300 font-semibold border border-purple-500/20">
                                                    🎬 Video Header
                                                </span>
                                            )}
                                            {selectedDirectTemplate.headerFormat === 'DOCUMENT' && (
                                                <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/20">
                                                    📄 PDF Header
                                                </span>
                                            )}
                                        </div>
                                    )}

                                    <TemplateFields template={selectedDirectTemplate} value={directValues} onChange={setDirectValues} mediaFile={directHeaderFile} onMediaFileChange={setDirectHeaderFile} showContent />

                                    {/* Recipient Details */}
                                    <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60 text-xs space-y-1">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-muted-foreground">Recipient:</span>
                                            <span className="font-bold text-foreground">{selectedThread.contactName}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-muted-foreground">Mobile:</span>
                                            <span className="font-mono text-foreground font-semibold">{selectedThread.phone}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-muted-foreground">Status:</span>
                                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Active Ready</span>
                                        </div>
                                    </div>
                                </div>

                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border/80 bg-muted/40 shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowDirectTemplateModal(false)}
                                className="text-xs h-8 px-4"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={isSendingDirectTemplate || !selectedDirectTemplate || directTemplates.length === 0}
                                className="bg-[#47b672] text-white hover:bg-[#349c5e] text-xs font-semibold gap-1.5 px-5 h-8 shadow-xs"
                            >
                                <Sparkles className="size-3.5" />
                                {isSendingDirectTemplate ? 'Dispatching to WhatsApp...' : '🚀 Send Template Directly'}
                            </Button>
                        </div>
                    </form>
                </div>
            )}
        </>
    );
}
