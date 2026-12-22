"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/dashboard/DashboardShell";
import MessengerAvatar from "@/components/messenger/MessengerAvatar";
import MessageBubble from "@/components/messenger/MessageBubble";
import SeenReceiptRow, {
  computeSeenByMessageId,
} from "@/components/messenger/SeenReceiptRow";
import { useMessengerPresence } from "@/lib/messenger/useMessengerPresence";
import {
  extractUrls,
  formatDateDivider,
  formatFileSize,
  formatLastSeen,
  formatShortChatDate,
  isUserOnline,
} from "@/lib/messenger/formatters";
import {
  formatConsultationTypeLabel,
  hasSuperAdminAccess,
  type DashboardProfile,
} from "@/lib/types/dashboard";
import type {
  ChatBookingSummary,
  ChatConversationItem,
  ChatMessageItem,
  ChatParticipantSummary,
  ChatReadReceipt,
} from "@/lib/types/messenger";
import {
  ArrowLeft,
  CalendarDays,
  CheckCheck,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";

interface PendingAttachment {
  attachment_url: string;
  attachment_name: string;
  attachment_type: string;
  attachment_size: number;
  signed_attachment_url: string | null;
}

export default function MessengerView({
  profile,
  unreadNotifications,
}: {
  profile: DashboardProfile;
  unreadNotifications: number;
}) {
  const searchParams = useSearchParams();
  const initialChatParam = searchParams.get("chat");
  const supabase = useMemo(() => createClient(), []);
  const onlineUserIds = useMessengerPresence(profile.id);

  const isStaff =
    profile.role === "secretary" || hasSuperAdminAccess(profile);

  const [conversations, setConversations] = useState<ChatConversationItem[]>(
    []
  );
  const [contacts, setContacts] = useState<ChatParticipantSummary[]>([]);
  const [staffMemberIds, setStaffMemberIds] = useState<string[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialChatParam
  );

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [bookings, setBookings] = useState<ChatBookingSummary[]>([]);
  const [readReceipts, setReadReceipts] = useState<ChatReadReceipt[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [listTab, setListTab] = useState<"all" | "patients" | "staff" | "unread">(
    "all"
  );

  const [draft, setDraft] = useState("");
  const [pendingAttachment, setPendingAttachment] =
    useState<PendingAttachment | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [apiLoadError, setApiLoadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Side drawers & modals
  const [rightDrawer, setRightDrawer] = useState<
    "none" | "media" | "bookings"
  >("none");
  const [mediaTab, setMediaTab] = useState<"photos" | "files" | "links">(
    "photos"
  );
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState("");
  const [newChatTab, setNewChatTab] = useState<"patients" | "staff">(
    "patients"
  );
  const [creatingChat, setCreatingChat] = useState(false);

  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [typingUser, setTypingUser] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeConvChannelRef = useRef<ReturnType<
    typeof supabase.channel
  > | null>(null);
  const activeConvIdRef = useRef<string | null>(activeConvId);
  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  const loadConversations = useCallback(
    async (autoInitPatient = false) => {
      try {
        const res = await fetch(
          `/api/messenger/conversations?includeContacts=${isStaff ? "1" : "0"}`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setApiLoadError(errData.error || "Unable to load Messenger.");
          return;
        }
        setApiLoadError(null);
        const data = await res.json();
        let convs: ChatConversationItem[] = data.conversations ?? [];

        // If patient has no thread yet, auto-create their Clinic Secretary Staff thread
        if (autoInitPatient && !isStaff && convs.length === 0) {
          const createRes = await fetch("/api/messenger/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          if (createRes.ok) {
            const refreshRes = await fetch(
              "/api/messenger/conversations?includeContacts=0",
              { cache: "no-store" }
            );
            if (refreshRes.ok) {
              const refreshData = await refreshRes.json();
              convs = refreshData.conversations ?? [];
            }
          }
        }

        setConversations(convs);
        if (data.contacts) setContacts(data.contacts);
        if (data.staffMemberIds) setStaffMemberIds(data.staffMemberIds);

        setActiveConvId((prev) => {
          if (prev && convs.some((c) => c.id === prev)) return prev;
          if (initialChatParam && convs.some((c) => c.id === initialChatParam)) {
            return initialChatParam;
          }
          return convs[0]?.id ?? null;
        });
      } finally {
        setLoadingConvs(false);
      }
    },
    [initialChatParam, isStaff]
  );

  useEffect(() => {
    loadConversations(true);
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convId: string, silent = false) => {
      if (!silent) {
        setLoadingMsgs(true);
      }
      try {
        const res = await fetch(
          `/api/messenger/conversations/${convId}/messages?includeBookings=${
            isStaff ? "1" : "0"
          }`,
          { cache: "no-store" }
        );
        if (!res.ok || convId !== activeConvIdRef.current) return;
        const data = await res.json();
        if (convId !== activeConvIdRef.current) return;
        setMessages(data.messages ?? []);
        setBookings(data.bookings ?? []);
        setReadReceipts(data.readReceipts ?? []);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
        );
      } finally {
        if (!silent && convId === activeConvIdRef.current) {
          setLoadingMsgs(false);
        }
      }
    },
    [isStaff]
  );

  const switchConversation = useCallback((nextConvId: string | null) => {
    if (nextConvId === activeConvIdRef.current) return;
    activeConvIdRef.current = nextConvId;
    setMessages([]);
    setBookings([]);
    setReadReceipts([]);
    setPendingAttachment(null);
    setErrorBanner(null);
    setTypingUser(null);
    setRightDrawer("none");
    setLoadingMsgs(Boolean(nextConvId));
    setActiveConvId(nextConvId);
  }, []);

  useEffect(() => {
    if (!activeConvId) return;
    let active = true;
    const convId = activeConvId;
    const run = async () => {
      try {
        const res = await fetch(
          `/api/messenger/conversations/${convId}/messages?includeBookings=${
            isStaff ? "1" : "0"
          }`,
          { cache: "no-store" }
        );
        if (!active || convId !== activeConvIdRef.current) return;
        if (!res.ok) {
          setLoadingMsgs(false);
          return;
        }
        const data = await res.json();
        if (!active || convId !== activeConvIdRef.current) return;
        setMessages(data.messages ?? []);
        setBookings(data.bookings ?? []);
        setReadReceipts(data.readReceipts ?? []);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
        );
      } finally {
        if (active && convId === activeConvIdRef.current) {
          setLoadingMsgs(false);
        }
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [activeConvId, isStaff]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeConvId]);

  // Realtime subscription for messages & conversations
  useEffect(() => {
    const channel = supabase
      .channel(`messenger:feed:${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
        },
        (payload) => {
          const newMsg = payload.new as {
            id: string;
            conversation_id: string;
            sender_id: string;
          };
          if (newMsg.conversation_id === activeConvIdRef.current) {
            if (newMsg.sender_id !== profile.id) {
              loadMessages(newMsg.conversation_id, true);
            }
          }
          loadConversations(false);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_conversations",
        },
        () => {
          loadConversations(false);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_read_receipts",
        },
        (payload) => {
          const rec = payload.new as {
            conversation_id?: string;
            user_id?: string;
            last_read_at?: string;
          };
          if (
            rec?.conversation_id &&
            rec.conversation_id === activeConvIdRef.current &&
            rec.user_id &&
            rec.user_id !== profile.id &&
            rec.last_read_at
          ) {
            setReadReceipts((prev) => {
              const exists = prev.some((r) => r.user_id === rec.user_id);
              if (exists) {
                return prev.map((r) =>
                  r.user_id === rec.user_id
                    ? { ...r, last_read_at: rec.last_read_at! }
                    : r
                );
              }
              loadMessages(rec.conversation_id!, true);
              return prev;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadConversations, loadMessages, profile.id, supabase]);

  // Background real-time safety sync (ensures instant updates even if a WS event is dropped/filtered)
  useEffect(() => {
    const syncNow = () => {
      if (document.visibilityState !== "visible") return;
      loadConversations(false);
      if (activeConvIdRef.current) {
        loadMessages(activeConvIdRef.current, true);
      }
    };

    const msgInterval = setInterval(() => {
      if (document.visibilityState === "visible" && activeConvIdRef.current) {
        loadMessages(activeConvIdRef.current, true);
      }
    }, 3000);

    const convInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadConversations(false);
      }
    }, 5000);

    window.addEventListener("focus", syncNow);
    document.addEventListener("visibilitychange", syncNow);

    return () => {
      clearInterval(msgInterval);
      clearInterval(convInterval);
      window.removeEventListener("focus", syncNow);
      document.removeEventListener("visibilitychange", syncNow);
    };
  }, [loadConversations, loadMessages]);

  // Typing & live message broadcast channel for active conversation
  useEffect(() => {
    if (!activeConvId) {
      activeConvChannelRef.current = null;
      return;
    }

    const typingChannel = supabase
      .channel(`messenger:typing:${activeConvId}`)
      .on("broadcast", { event: "typing" }, (payload) => {
        const senderId = payload.payload?.userId as string | undefined;
        const senderName = payload.payload?.name as string | undefined;
        if (!senderId || senderId === profile.id) return;
        setTypingUser(senderName || "Someone");
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => setTypingUser(null), 2500);
      })
      .on("broadcast", { event: "new_message" }, (payload) => {
        const senderId = payload.payload?.senderId as string | undefined;
        const convId = payload.payload?.conversationId as string | undefined;
        if (!convId || senderId === profile.id) return;
        if (convId === activeConvIdRef.current) {
          loadMessages(convId, true);
        }
        loadConversations(false);
      })
      .subscribe();

    activeConvChannelRef.current = typingChannel;

    return () => {
      if (activeConvChannelRef.current === typingChannel) {
        activeConvChannelRef.current = null;
      }
      setTypingUser(null);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      supabase.removeChannel(typingChannel);
    };
  }, [activeConvId, loadConversations, loadMessages, profile.id, supabase]);

  const emitTyping = () => {
    if (!activeConvId || !activeConvChannelRef.current) return;
    activeConvChannelRef.current.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: profile.id, name: profile.full_name },
    });
  };

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId]
  );

  const isPeerOnline = useCallback(
    (conv: ChatConversationItem): boolean => {
      if (conv.type === "patient_support" && !isStaff) {
        // Patient sees Clinic Secretary Staff as online if ANY staff is online
        if (staffMemberIds.some((id) => onlineUserIds.has(id))) return true;
        return isUserOnline(conv.peer.last_seen_at);
      }
      return isUserOnline(conv.peer.last_seen_at, onlineUserIds, conv.peer.id);
    },
    [isStaff, onlineUserIds, staffMemberIds]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (listTab === "patients" && c.type !== "patient_support") return false;
      if (listTab === "staff" && c.type !== "staff_direct") return false;
      if (listTab === "unread" && c.unread_count === 0) return false;
      if (!q) return true;
      return [c.peer.full_name, c.peer.email, c.last_message_preview]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [conversations, listTab, searchQuery]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unread_count, 0),
    [conversations]
  );

  const handleFileUpload = async (file: File) => {
    if (!activeConvId) return;
    setErrorBanner(null);
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("conversationId", activeConvId);

      const res = await fetch("/api/messenger/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Failed to upload file.");
        return;
      }
      setPendingAttachment(data);
    } catch {
      setErrorBanner("Failed to upload file. Please try again.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeConvId || sending || uploadingFile) return;
    const text = draft.trim();
    if (!text && !pendingAttachment) return;

    setSending(true);
    setErrorBanner(null);
    try {
      const res = await fetch(
        `/api/messenger/conversations/${activeConvId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: text || null,
            attachment_url: pendingAttachment?.attachment_url ?? null,
            attachment_name: pendingAttachment?.attachment_name ?? null,
            attachment_type: pendingAttachment?.attachment_type ?? null,
            attachment_size: pendingAttachment?.attachment_size ?? null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Failed to send message.");
        return;
      }

      setDraft("");
      setPendingAttachment(null);
      if (data.message) {
        const sent = data.message as ChatMessageItem;
        setMessages((prev) =>
          prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
        );
      }
      activeConvChannelRef.current?.send({
        type: "broadcast",
        event: "new_message",
        payload: { conversationId: activeConvId, senderId: profile.id },
      });
      loadConversations(false);
    } catch {
      setErrorBanner("Network error while sending message.");
    } finally {
      setSending(false);
    }
  };

  const handleOpenContactChat = async (targetUserId: string) => {
    setCreatingChat(true);
    try {
      const res = await fetch("/api/messenger/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json();
      if (res.ok && data.conversationId) {
        setNewChatOpen(false);
        switchConversation(data.conversationId);
        await loadConversations(false);
      }
    } finally {
      setCreatingChat(false);
    }
  };

  const seenByMessageId = useMemo(
    () => computeSeenByMessageId(messages, readReceipts),
    [messages, readReceipts]
  );

  // Shared Photos, Files, Links from current messages
  const sharedMedia = useMemo(() => {
    const photos: ChatMessageItem[] = [];
    const files: ChatMessageItem[] = [];
    const links: { url: string; created_at: string; senderName: string }[] = [];

    for (const m of messages) {
      if (m.attachment_type?.startsWith("image/") && m.signed_attachment_url) {
        photos.push(m);
      } else if (m.attachment_url && m.signed_attachment_url) {
        files.push(m);
      }
      for (const url of extractUrls(m.body)) {
        links.push({
          url,
          created_at: m.created_at,
          senderName: m.sender?.full_name || "User",
        });
      }
    }
    return { photos, files, links };
  }, [messages]);

  const filteredContacts = useMemo(() => {
    const q = newChatSearch.trim().toLowerCase();
    return contacts.filter((c) => {
      const cIsStaff =
        c.role === "secretary" ||
        hasSuperAdminAccess({
          role: c.role,
          has_admin_access: c.has_admin_access,
        });
      if (newChatTab === "patients" && cIsStaff) return false;
      if (newChatTab === "staff" && !cIsStaff) return false;
      if (!q) return true;
      return [c.full_name, c.email, c.mobile_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [contacts, newChatSearch, newChatTab]);

  const myRoleLabel = hasSuperAdminAccess(profile)
    ? "Super Admin"
    : profile.role === "secretary"
      ? "Secretary"
      : "Patient";

  return (
    <DashboardShell
      profile={profile}
      unreadNotifications={unreadNotifications}
    >
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#567483]">
              Messages
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0D3B55]">
              Messenger
            </h1>
            <p className="text-xs text-[#5E7C8B]">
              {isStaff
                ? "Live communication with clinic patients and staff"
                : "Live communication with clinic secretary staff"}
            </p>
          </div>
        </div>

        {/* Main Split Messenger Container */}
        <div className="flex h-[calc(100vh-13.5rem)] min-h-[540px] overflow-hidden rounded-2xl border border-[#DCE7EC] bg-white shadow-xs">
          {/* LEFT SIDEBAR: Conversations */}
          <aside
            className={`${
              activeConvId ? "hidden md:flex" : "flex"
            } w-full flex-col border-r border-[#E6EFF3] bg-white md:w-80 lg:w-90 shrink-0`}
          >
            {/* Sidebar Header */}
            <div className="flex items-center justify-between bg-gradient-to-r from-[#073B3A] to-[#0D3B55] px-4 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                  <MessageSquare className="h-4 w-4 text-emerald-200" />
                </div>
                <div>
                  <h2 className="text-sm font-bold tracking-tight">Messages</h2>
                  <p className="text-[11px] text-emerald-100/85">
                    {totalUnread === 0 ? (
                      <span className="inline-flex items-center gap-1">
                        All caught up <CheckCheck className="h-3 w-3 text-emerald-300" />
                      </span>
                    ) : (
                      `${totalUnread} unread message${totalUnread > 1 ? "s" : ""}`
                    )}
                  </p>
                </div>
              </div>

              {isStaff && (
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  title="New conversation"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Current User Online Status Card */}
            <div className="flex items-center justify-between border-b border-[#EDF3F6] bg-[#F8FBFD] px-4 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessengerAvatar
                  name={profile.full_name}
                  avatarUrl={profile.avatar_url}
                  isOnline
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#0D3B55]">
                    {profile.full_name}
                  </p>
                  <p className="text-[10px] text-[#6B8794]">{myRoleLabel}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Online
              </span>
            </div>

            {/* Search & Filter Tabs */}
            <div className="space-y-2 border-b border-[#EDF3F6] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7A94A0]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isStaff
                      ? "Search patient, staff, or message..."
                      : "Search messages..."
                  }
                  className="w-full rounded-xl border border-[#DCE7EC] bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#0D3B55] placeholder-[#7A94A0] focus:border-[#073B3A] focus:bg-white focus:outline-none"
                />
              </div>

              {isStaff && (
                <div className="flex gap-1">
                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "patients", label: "Patients" },
                      { key: "staff", label: "Staff" },
                      { key: "unread", label: "Unread" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setListTab(t.key)}
                      className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        listTab === t.key
                          ? "bg-[#073B3A] text-white"
                          : "bg-[#F3F7F9] text-[#567483] hover:bg-[#E6EFF3]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Conversation List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F8]">
              {apiLoadError ? (
                <div className="px-6 py-10 text-center">
                  <p className="text-xs font-bold text-amber-700">
                    Messenger setup required
                  </p>
                  <p className="mt-1 text-[11px] text-[#6B8794]">
                    {apiLoadError}
                  </p>
                </div>
              ) : loadingConvs ? (
                <div className="flex items-center justify-center py-12 text-xs text-[#6B8794]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading conversations...
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-xs font-semibold text-[#3C5C6E]">
                    No conversations found
                  </p>
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => setNewChatOpen(true)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#094D4C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Start a chat
                    </button>
                  )}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isActive = conv.id === activeConvId;
                  const online = isPeerOnline(conv);
                  const peerRoleBadge =
                    conv.type === "staff_direct"
                      ? hasSuperAdminAccess({
                          role: conv.peer.role,
                          has_admin_access: conv.peer.has_admin_access,
                        })
                        ? "Super Admin"
                        : "Secretary"
                      : null;

                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => {
                        switchConversation(conv.id);
                      }}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                        isActive
                          ? "bg-[#EFF7F7] ring-1 ring-inset ring-[#073B3A]/20"
                          : "hover:bg-[#F8FBFD]"
                      }`}
                    >
                      <MessengerAvatar
                        name={conv.peer.full_name}
                        avatarUrl={conv.peer.avatar_url}
                        isOnline={online}
                        variant="dark"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="truncate text-xs font-bold text-[#0D1E24]">
                              {conv.peer.full_name}
                            </p>
                            {peerRoleBadge && (
                              <span className="shrink-0 rounded bg-[#E6F4F1] px-1.5 py-0.5 text-[9px] font-bold text-[#073B3A]">
                                {peerRoleBadge}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 text-[10px] text-[#7A94A0]">
                            {formatShortChatDate(conv.last_message_at)}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              conv.unread_count > 0
                                ? "font-semibold text-[#0D1E24]"
                                : "text-[#6B8794]"
                            }`}
                          >
                            {conv.last_message_preview || "No messages yet"}
                          </p>
                          {conv.unread_count > 0 && (
                            <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-[#073B3A] px-1 text-[10px] font-bold text-white">
                              {conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT PANE: Active Thread */}
          <section
            className={`${
              activeConvId ? "flex" : "hidden md:flex"
            } relative min-w-0 flex-1 flex-col bg-white`}
            onDragOver={(e) => {
              e.preventDefault();
              if (activeConvId) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file && activeConvId) handleFileUpload(file);
            }}
          >
            {isDragging && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#073B3A]/10 backdrop-blur-[1px]">
                <div className="rounded-2xl border-2 border-dashed border-[#073B3A] bg-white px-6 py-4 text-sm font-bold text-[#073B3A] shadow-md">
                  Drop file or photo to attach
                </div>
              </div>
            )}

            {!activeConversation ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F4F1] text-[#073B3A]">
                  <MessageSquare className="h-7 w-7" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#0D3B55]">
                  Select a conversation
                </h3>
                <p className="mt-1 max-w-xs text-xs text-[#6B8794]">
                  {isStaff
                    ? "Choose a patient or staff conversation from the left, or click + to start a new message."
                    : "Message our clinic secretary staff anytime for inquiries, bookings, or follow-ups."}
                </p>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF3F6] px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveConvId(null)}
                      className="rounded-lg p-1.5 text-[#567483] hover:bg-[#F3F7F9] md:hidden"
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

                    <MessengerAvatar
                      name={activeConversation.peer.full_name}
                      avatarUrl={activeConversation.peer.avatar_url}
                      isOnline={isPeerOnline(activeConversation)}
                      variant="dark"
                    />

                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[#0D1E24]">
                        {activeConversation.peer.full_name}
                      </h3>
                      <p className="flex items-center gap-1.5 text-[11px] text-[#5E7C8B]">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isPeerOnline(activeConversation)
                              ? "bg-emerald-500"
                              : "bg-slate-300"
                          }`}
                        />
                        <span>
                          {formatLastSeen(
                            activeConversation.peer.last_seen_at,
                            isPeerOnline(activeConversation)
                          )}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Header Action Buttons */}
                  <div className="flex items-center gap-2">
                    {isStaff &&
                      activeConversation.type === "patient_support" && (
                        <button
                          type="button"
                          onClick={() =>
                            setRightDrawer((prev) =>
                              prev === "bookings" ? "none" : "bookings"
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            rightDrawer === "bookings"
                              ? "border-[#073B3A] bg-[#073B3A] text-white"
                              : "border-[#DCE7EC] bg-white text-[#0D3B55] hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <CalendarDays className="h-3.5 w-3.5" />
                          <span>Patient &amp; Bookings</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              rightDrawer === "bookings"
                                ? "bg-white/20 text-white"
                                : "bg-[#EFF4F7] text-[#0D3B55]"
                            }`}
                          >
                            {activeConversation.bookings_count ?? bookings.length}
                          </span>
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() =>
                        setRightDrawer((prev) =>
                          prev === "media" ? "none" : "media"
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        rightDrawer === "media"
                          ? "border-[#073B3A] bg-[#073B3A] text-white"
                          : "border-[#DCE7EC] bg-white text-[#0D3B55] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>Photos · Files · Links</span>
                    </button>
                  </div>
                </div>

                {/* Thread Body + Optional Right Drawer */}
                <div className="flex min-h-0 flex-1">
                  {/* Messages Scroll Area */}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F4F9FB]">
                      {loadingMsgs ? (
                        <div className="flex h-full items-center justify-center text-xs text-[#6B8794]">
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Loading messages...
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[#6B8794]">
                          <p className="font-semibold text-[#3C5C6E]">
                            No messages yet
                          </p>
                          <p className="mt-1">
                            Send a message or attach a file to start the conversation.
                          </p>
                        </div>
                      ) : (
                        messages.map((msg, idx) => {
                          const prevMsg = idx > 0 ? messages[idx - 1] : null;
                          const currDivider = formatDateDivider(msg.created_at);
                          const prevDivider = prevMsg
                            ? formatDateDivider(prevMsg.created_at)
                            : "";
                          const showDivider = currDivider !== prevDivider;

                          return (
                            <div key={msg.id} className="space-y-3">
                              {showDivider && (
                                <div className="flex items-center gap-3 py-1">
                                  <div className="h-px flex-1 bg-[#E4EDF1]" />
                                  <span className="text-[10px] font-bold tracking-wider text-[#7A94A0]">
                                    {currDivider}
                                  </span>
                                  <div className="h-px flex-1 bg-[#E4EDF1]" />
                                </div>
                              )}
                              <MessageBubble
                                message={msg}
                                isOwn={msg.sender_id === profile.id}
                                onImageClick={(url, name) =>
                                  setLightboxImage({ url, name })
                                }
                              />
                              <SeenReceiptRow
                                seenBy={seenByMessageId.get(msg.id) ?? []}
                                isLatestOwnMessage={
                                  idx === messages.length - 1 &&
                                  msg.sender_id === profile.id
                                }
                                isDelivered={
                                  isPeerOnline(activeConversation) ||
                                  Boolean(activeConversation.peer.last_seen_at)
                                }
                              />
                            </div>
                          );
                        })
                      )}

                      {typingUser && (
                        <div className="flex items-center gap-2 text-[11px] italic text-[#5E7C8B]">
                          <span>{typingUser} is typing...</span>
                        </div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Error Banner */}
                    {errorBanner && (
                      <div className="flex items-center justify-between border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
                        <span>{errorBanner}</span>
                        <button
                          type="button"
                          onClick={() => setErrorBanner(null)}
                          className="font-bold hover:underline"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}

                    {/* Pending Attachment Preview */}
                    {pendingAttachment && (
                      <div className="flex items-center justify-between border-t border-[#EDF3F6] bg-[#F4F9FB] px-4 py-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {pendingAttachment.attachment_type.startsWith(
                            "image/"
                          ) && pendingAttachment.signed_attachment_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={pendingAttachment.signed_attachment_url}
                              alt={pendingAttachment.attachment_name}
                              className="h-10 w-10 rounded-lg object-cover border border-[#DCE7EC]"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E6F4F1] text-[#073B3A]">
                              <FileText className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#0D3B55]">
                              {pendingAttachment.attachment_name}
                            </p>
                            <p className="text-[10px] text-[#6B8794]">
                              {formatFileSize(pendingAttachment.attachment_size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPendingAttachment(null)}
                          className="rounded-lg p-1 text-[#6B8794] hover:bg-white hover:text-red-600"
                          aria-label="Remove attachment"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {/* Message Composer */}
                    <form
                      onSubmit={handleSend}
                      className="flex items-end gap-2 border-t border-[#EDF3F6] bg-white px-4 py-3"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file);
                        }}
                      />

                      <button
                        type="button"
                        disabled={uploadingFile}
                        onClick={() => fileInputRef.current?.click()}
                        title="Attach file or photo"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE7EC] bg-[#F8FAFC] text-[#3C5C6E] transition hover:bg-[#E6F4F1] hover:text-[#073B3A] disabled:opacity-50"
                      >
                        {uploadingFile ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Paperclip className="h-4 w-4" />
                        )}
                      </button>

                      <textarea
                        rows={1}
                        value={draft}
                        onChange={(e) => {
                          setDraft(e.target.value);
                          emitTyping();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                          }
                        }}
                        placeholder="Type a message..."
                        className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-[#DCE7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0D1E24] placeholder-[#7A94A0] focus:border-[#073B3A] focus:bg-white focus:outline-none"
                      />

                      <button
                        type="submit"
                        disabled={
                          sending ||
                          uploadingFile ||
                          (!draft.trim() && !pendingAttachment)
                        }
                        className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#073B3A] px-4 text-xs font-bold text-white transition hover:bg-[#0A4E4D] disabled:opacity-45"
                      >
                        {sending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </form>
                  </div>

                  {/* RIGHT DRAWER: Photos · Files · Links OR Patient & Bookings */}
                  {rightDrawer !== "none" && (
                    <aside className="w-72 shrink-0 border-l border-[#EDF3F6] bg-[#FAFDFE] flex flex-col overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#EDF3F6] px-4 py-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0D3B55]">
                          {rightDrawer === "bookings"
                            ? "Patient & Bookings"
                            : "Shared Media"}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setRightDrawer("none")}
                          className="rounded-lg p-1 text-[#6B8794] hover:bg-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {rightDrawer === "bookings" ? (
                        <div className="flex-1 overflow-y-auto p-4 space-y-4">
                          <div className="rounded-xl border border-[#DCE7EC] bg-white p-3 space-y-1">
                            <p className="text-xs font-bold text-[#0D3B55]">
                              {activeConversation.peer.full_name}
                            </p>
                            {activeConversation.peer.email && (
                              <p className="truncate text-[11px] text-[#5E7C8B]">
                                {activeConversation.peer.email}
                              </p>
                            )}
                            {activeConversation.peer.mobile_number && (
                              <p className="text-[11px] text-[#5E7C8B]">
                                {activeConversation.peer.mobile_number}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B8794]">
                              Bookings ({bookings.length})
                            </p>
                            {bookings.length === 0 ? (
                              <p className="text-xs text-[#6B8794]">
                                No bookings found for this patient.
                              </p>
                            ) : (
                              bookings.map((b) => (
                                <div
                                  key={b.id}
                                  className="rounded-xl border border-[#DCE7EC] bg-white p-3 space-y-1 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-[#0D3B55]">
                                      {b.appointment_number}
                                    </span>
                                    <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 text-[10px] font-bold capitalize text-[#073B3A]">
                                      {b.status.replace("_", " ")}
                                    </span>
                                  </div>
                                  <p className="font-medium text-[#3C5C6E]">
                                    {formatConsultationTypeLabel(
                                      b.consultation_type
                                    )}{" "}
                                    · {b.consultation_method}
                                  </p>
                                  <p className="text-[11px] text-[#6B8794]">
                                    {new Date(b.scheduled_at).toLocaleString(
                                      "en-PH",
                                      {
                                        month: "short",
                                        day: "numeric",
                                        hour: "numeric",
                                        minute: "2-digit",
                                      }
                                    )}
                                  </p>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-1 flex-col overflow-hidden">
                          <div className="flex border-b border-[#EDF3F6] px-3 pt-2 gap-1">
                            {(
                              [
                                {
                                  key: "photos",
                                  label: `Photos (${sharedMedia.photos.length})`,
                                },
                                {
                                  key: "files",
                                  label: `Files (${sharedMedia.files.length})`,
                                },
                                {
                                  key: "links",
                                  label: `Links (${sharedMedia.links.length})`,
                                },
                              ] as const
                            ).map((t) => (
                              <button
                                key={t.key}
                                type="button"
                                onClick={() => setMediaTab(t.key)}
                                className={`flex-1 border-b-2 pb-2 text-[11px] font-semibold transition ${
                                  mediaTab === t.key
                                    ? "border-[#073B3A] text-[#073B3A]"
                                    : "border-transparent text-[#6B8794] hover:text-[#0D3B55]"
                                }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex-1 overflow-y-auto p-3">
                            {mediaTab === "photos" && (
                              sharedMedia.photos.length === 0 ? (
                                <div className="py-10 text-center text-xs text-[#6B8794]">
                                  <ImageIcon className="mx-auto mb-2 h-5 w-5 opacity-50" />
                                  No shared photos yet
                                </div>
                              ) : (
                                <div className="grid grid-cols-2 gap-2">
                                  {sharedMedia.photos.map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() =>
                                        setLightboxImage({
                                          url: p.signed_attachment_url!,
                                          name: p.attachment_name || "Photo",
                                        })
                                      }
                                      className="overflow-hidden rounded-lg border border-[#DCE7EC] aspect-square"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={p.signed_attachment_url!}
                                        alt={p.attachment_name || "Photo"}
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )
                            )}

                            {mediaTab === "files" && (
                              sharedMedia.files.length === 0 ? (
                                <div className="py-10 text-center text-xs text-[#6B8794]">
                                  <FileText className="mx-auto mb-2 h-5 w-5 opacity-50" />
                                  No shared files yet
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  {sharedMedia.files.map((f) => (
                                    <a
                                      key={f.id}
                                      href={f.signed_attachment_url!}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-2 rounded-xl border border-[#DCE7EC] bg-white p-2.5 text-xs hover:bg-[#F3F7F9]"
                                    >
                                      <FileText className="h-4 w-4 shrink-0 text-[#073B3A]" />
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate font-semibold text-[#0D3B55]">
                                          {f.attachment_name || "File"}
                                        </p>
                                        <p className="text-[10px] text-[#6B8794]">
                                          {formatFileSize(f.attachment_size)}
                                        </p>
                                      </div>
                                    </a>
                                  ))}
                                </div>
                              )
                            )}

                            {mediaTab === "links" && (
                              sharedMedia.links.length === 0 ? (
                                <div className="py-10 text-center text-xs text-[#6B8794]">
                                  <Link2 className="mx-auto mb-2 h-5 w-5 opacity-50" />
                                  No shared links yet
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  {sharedMedia.links.map((l, i) => (
                                    <a
                                      key={`${l.url}-${i}`}
                                      href={l.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-2 rounded-xl border border-[#DCE7EC] bg-white p-2.5 text-xs text-[#0D3B55] hover:bg-[#F3F7F9]"
                                    >
                                      <Link2 className="h-3.5 w-3.5 shrink-0 text-[#073B3A]" />
                                      <span className="min-w-0 flex-1 truncate">
                                        {l.url}
                                      </span>
                                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                                    </a>
                                  ))}
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </aside>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* NEW CHAT MODAL (Staff: message any patient or staff member) */}
      {newChatOpen && isStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE7EC] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EDF3F6] px-5 py-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#073B3A]" />
                <h3 className="text-sm font-bold text-[#0D3B55]">
                  New Conversation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="rounded-lg p-1 text-[#6B8794] hover:bg-[#F3F7F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewChatTab("patients")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                    newChatTab === "patients"
                      ? "bg-[#073B3A] text-white"
                      : "bg-[#F3F7F9] text-[#567483]"
                  }`}
                >
                  Patients
                </button>
                <button
                  type="button"
                  onClick={() => setNewChatTab("staff")}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                    newChatTab === "staff"
                      ? "bg-[#073B3A] text-white"
                      : "bg-[#F3F7F9] text-[#567483]"
                  }`}
                >
                  Secretary &amp; Admin Staff
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7A94A0]" />
                <input
                  type="text"
                  value={newChatSearch}
                  onChange={(e) => setNewChatSearch(e.target.value)}
                  placeholder={`Search ${newChatTab}...`}
                  className="w-full rounded-xl border border-[#DCE7EC] bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#0D3B55] focus:border-[#073B3A] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F8] rounded-xl border border-[#EDF3F6]">
                {filteredContacts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6B8794]">
                    No matching contacts found.
                  </p>
                ) : (
                  filteredContacts.map((contact) => {
                    const online = isUserOnline(
                      contact.last_seen_at,
                      onlineUserIds,
                      contact.id
                    );
                    const roleText = hasSuperAdminAccess({
                      role: contact.role,
                      has_admin_access: contact.has_admin_access,
                    })
                      ? "Super Admin"
                      : contact.role === "secretary"
                        ? "Secretary"
                        : "Patient";
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        disabled={creatingChat}
                        onClick={() => handleOpenContactChat(contact.id)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F8FBFD] disabled:opacity-50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MessengerAvatar
                            name={contact.full_name}
                            avatarUrl={contact.avatar_url}
                            isOnline={online}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#0D3B55]">
                              {contact.full_name}
                            </p>
                            <p className="truncate text-[11px] text-[#6B8794]">
                              {roleText} · {formatLastSeen(contact.last_seen_at, online)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg bg-[#E6F4F1] px-2.5 py-1 text-[11px] font-bold text-[#073B3A]">
                          Message
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IMAGE LIGHTBOX */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute -top-10 right-0 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              className="max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
