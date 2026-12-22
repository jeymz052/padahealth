"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import MessengerAvatar from "@/components/messenger/MessengerAvatar";
import MessageBubble from "@/components/messenger/MessageBubble";
import SeenReceiptRow, {
  computeSeenByMessageId,
} from "@/components/messenger/SeenReceiptRow";
import { useMessengerPresence } from "@/lib/messenger/useMessengerPresence";
import {
  formatLastSeen,
  formatShortChatDate,
  isUserOnline,
} from "@/lib/messenger/formatters";
import { hasSuperAdminAccess, type DashboardProfile } from "@/lib/types/dashboard";
import type {
  ChatConversationItem,
  ChatMessageItem,
  ChatParticipantSummary,
  ChatReadReceipt,
} from "@/lib/types/messenger";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  FileText,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";

export default function FloatingMessengerWidget({
  profile,
  onUnreadCountChange,
}: {
  profile: DashboardProfile;
  onUnreadCountChange?: (count: number) => void;
}) {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const onlineUserIds = useMessengerPresence(profile.id);

  const isStaff =
    profile.role === "secretary" || hasSuperAdminAccess(profile);
  const canUseMessenger = profile.role === "patient" || isStaff;
  const isOnMessagesPage = pathname === "/dashboard/messages";

  const [open, setOpen] = useState(false);
  const [conversations, setConversations] = useState<ChatConversationItem[]>(
    []
  );
  const [contacts, setContacts] = useState<ChatParticipantSummary[]>([]);
  const [staffMemberIds, setStaffMemberIds] = useState<string[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "patients" | "staff">(
    "all"
  );
  const [showNewChat, setShowNewChat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [readReceipts, setReadReceipts] = useState<ChatReadReceipt[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    attachment_url: string;
    attachment_name: string;
    attachment_type: string;
    attachment_size: number;
    signed_attachment_url: string | null;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeConvChannelRef = useRef<ReturnType<
    typeof supabase.channel
  > | null>(null);
  const selectedConvIdRef = useRef<string | null>(selectedConvId);
  useEffect(() => {
    selectedConvIdRef.current = selectedConvId;
  }, [selectedConvId]);

  const switchConversation = useCallback((nextConvId: string | null) => {
    if (nextConvId === selectedConvIdRef.current) return;
    selectedConvIdRef.current = nextConvId;
    setMessages([]);
    setReadReceipts([]);
    setPendingFile(null);
    setLoadingMsgs(Boolean(nextConvId));
    setSelectedConvId(nextConvId);
  }, []);

  const fetchConversations = useCallback(
    async (autoInitPatient = false) => {
      if (!canUseMessenger) return;
      try {
        const res = await fetch(
          `/api/messenger/conversations?includeContacts=${isStaff ? "1" : "0"}`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setApiError(errData.error || "Unable to load messages.");
          return;
        }
        setApiError(null);
        const data = await res.json();
        let convs: ChatConversationItem[] = data.conversations ?? [];

        if (autoInitPatient && !isStaff && convs.length === 0) {
          const createRes = await fetch("/api/messenger/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          if (createRes.ok) {
            const r2 = await fetch(
              "/api/messenger/conversations?includeContacts=0",
              { cache: "no-store" }
            );
            if (r2.ok) {
              const d2 = await r2.json();
              convs = d2.conversations ?? [];
            }
          }
        }

        setConversations(convs);
        if (data.contacts) setContacts(data.contacts);
        if (data.staffMemberIds) setStaffMemberIds(data.staffMemberIds);
        const unread = convs.reduce((sum, c) => sum + c.unread_count, 0);
        setTotalUnread(unread);
        onUnreadCountChange?.(unread);
      } catch {
        setApiError("Network error while loading messages.");
      }
    },
    [canUseMessenger, isStaff, onUnreadCountChange]
  );

  useEffect(() => {
    if (!canUseMessenger) return;
    let active = true;
    const run = async () => {
      await fetchConversations(false);
      if (active) setLoading(false);
    };
    run();
    return () => {
      active = false;
    };
  }, [canUseMessenger, fetchConversations]);

  useEffect(() => {
    if (!selectedConvId || !open) return;
    let active = true;
    const convId = selectedConvId;
    const run = async () => {
      try {
        const res = await fetch(
          `/api/messenger/conversations/${convId}/messages?includeBookings=0`,
          { cache: "no-store" }
        );
        if (!active || convId !== selectedConvIdRef.current) return;
        if (!res.ok) {
          setLoadingMsgs(false);
          return;
        }
        const data = await res.json();
        if (!active || convId !== selectedConvIdRef.current) return;
        setMessages(data.messages ?? []);
        setReadReceipts(data.readReceipts ?? []);
        setConversations((prev) => {
          const next = prev.map((c) =>
            c.id === convId ? { ...c, unread_count: 0 } : c
          );
          const unread = next.reduce((sum, c) => sum + c.unread_count, 0);
          setTotalUnread(unread);
          onUnreadCountChange?.(unread);
          return next;
        });
      } finally {
        if (active && convId === selectedConvIdRef.current) {
          setLoadingMsgs(false);
        }
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [selectedConvId, open, onUnreadCountChange]);

  const fetchActiveMessagesSilent = useCallback(async (convId: string) => {
    try {
      const res = await fetch(
        `/api/messenger/conversations/${convId}/messages?includeBookings=0`,
        { cache: "no-store" }
      );
      if (!res.ok || convId !== selectedConvIdRef.current) return;
      const data = await res.json();
      if (convId !== selectedConvIdRef.current) return;
      setMessages(data.messages ?? []);
      setReadReceipts(data.readReceipts ?? []);
    } catch {
      // Ignore background refresh errors
    }
  }, []);

  useEffect(() => {
    if (!canUseMessenger) return;
    const channel = supabase
      .channel(`floating-messenger:${profile.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        async (payload) => {
          const msg = payload.new as {
            conversation_id: string;
            sender_id: string;
          };
          if (
            selectedConvIdRef.current &&
            msg.conversation_id === selectedConvIdRef.current &&
            msg.sender_id !== profile.id
          ) {
            await fetchActiveMessagesSilent(msg.conversation_id);
          }
          fetchConversations(false);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_conversations" },
        () => {
          fetchConversations(false);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_read_receipts" },
        (payload) => {
          const rec = payload.new as {
            conversation_id?: string;
            user_id?: string;
            last_read_at?: string;
          };
          if (
            rec?.conversation_id &&
            rec.conversation_id === selectedConvIdRef.current &&
            rec.user_id &&
            rec.user_id !== profile.id &&
            rec.last_read_at
          ) {
            setReadReceipts((prev) =>
              prev.some((r) => r.user_id === rec.user_id)
                ? prev.map((r) =>
                    r.user_id === rec.user_id
                      ? { ...r, last_read_at: rec.last_read_at! }
                      : r
                  )
                : prev
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    canUseMessenger,
    fetchActiveMessagesSilent,
    fetchConversations,
    profile.id,
    supabase,
  ]);

  // Broadcast listener for instant message sync with full MessengerView
  useEffect(() => {
    if (!canUseMessenger || !selectedConvId || !open) {
      activeConvChannelRef.current = null;
      return;
    }

    const convChannel = supabase
      .channel(`messenger:typing:${selectedConvId}`)
      .on("broadcast", { event: "new_message" }, (payload) => {
        const senderId = payload.payload?.senderId as string | undefined;
        const convId = payload.payload?.conversationId as string | undefined;
        if (!convId || senderId === profile.id) return;
        if (convId === selectedConvIdRef.current) {
          fetchActiveMessagesSilent(convId);
        }
        fetchConversations(false);
      })
      .subscribe();

    activeConvChannelRef.current = convChannel;

    return () => {
      if (activeConvChannelRef.current === convChannel) {
        activeConvChannelRef.current = null;
      }
      supabase.removeChannel(convChannel);
    };
  }, [
    canUseMessenger,
    fetchActiveMessagesSilent,
    fetchConversations,
    open,
    profile.id,
    selectedConvId,
    supabase,
  ]);

  // Background real-time safety sync
  useEffect(() => {
    if (!canUseMessenger) return;
    const syncNow = () => {
      if (document.visibilityState !== "visible") return;
      fetchConversations(false);
      if (open && selectedConvIdRef.current) {
        fetchActiveMessagesSilent(selectedConvIdRef.current);
      }
    };

    const msgInterval = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        open &&
        selectedConvIdRef.current
      ) {
        fetchActiveMessagesSilent(selectedConvIdRef.current);
      }
    }, 3000);

    const convInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchConversations(false);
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
  }, [
    canUseMessenger,
    fetchActiveMessagesSilent,
    fetchConversations,
    open,
  ]);

  useEffect(() => {
    if (open && selectedConvId) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open, selectedConvId]);

  const seenByMessageId = useMemo(
    () => computeSeenByMessageId(messages, readReceipts),
    [messages, readReceipts]
  );

  if (!canUseMessenger || isOnMessagesPage) {
    return null;
  }

  const isPeerOnline = (conv: ChatConversationItem) => {
    if (conv.type === "patient_support" && !isStaff) {
      if (staffMemberIds.some((id) => onlineUserIds.has(id))) return true;
      return isUserOnline(conv.peer.last_seen_at);
    }
    return isUserOnline(conv.peer.last_seen_at, onlineUserIds, conv.peer.id);
  };

  const filteredConversations = conversations.filter((c) => {
    if (isStaff && filterTab === "patients" && c.type !== "patient_support") {
      return false;
    }
    if (isStaff && filterTab === "staff" && c.type !== "staff_direct") {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [c.peer.full_name, c.last_message_preview]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const filteredContacts = contacts.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [c.full_name, c.email, c.mobile_number]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const selectedConv =
    conversations.find((c) => c.id === selectedConvId) ?? null;

  const handleOpenPopup = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      await fetchConversations(!isStaff);
    }
  };

  const handleStartChat = async (targetUserId: string) => {
    setCreatingChat(true);
    try {
      const res = await fetch("/api/messenger/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json();
      if (res.ok && data.conversationId) {
        await fetchConversations(false);
        setShowNewChat(false);
        switchConversation(data.conversationId);
      }
    } finally {
      setCreatingChat(false);
    }
  };

  const handleUploadFile = async (file: File) => {
    if (!selectedConvId) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("conversationId", selectedConvId);
      const res = await fetch("/api/messenger/upload", {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        setPendingFile(data);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedConvId || sending || uploading) return;
    const text = draft.trim();
    if (!text && !pendingFile) return;

    setSending(true);
    try {
      const res = await fetch(
        `/api/messenger/conversations/${selectedConvId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: text || null,
            attachment_url: pendingFile?.attachment_url ?? null,
            attachment_name: pendingFile?.attachment_name ?? null,
            attachment_type: pendingFile?.attachment_type ?? null,
            attachment_size: pendingFile?.attachment_size ?? null,
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        setDraft("");
        setPendingFile(null);
        if (data.message) {
          const sent = data.message as ChatMessageItem;
          setMessages((prev) =>
            prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
          );
        }
        activeConvChannelRef.current?.send({
          type: "broadcast",
          event: "new_message",
          payload: { conversationId: selectedConvId, senderId: profile.id },
        });
        fetchConversations(false);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-2.5 sm:right-5 sm:bottom-5">
      {open && (
        <div className="flex h-[min(520px,calc(100vh-6rem))] w-[min(370px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[#CBE0E8] bg-white shadow-[0_20px_50px_rgba(7,59,58,0.18)]">
          {!selectedConv ? (
            <>
              {/* Branded Clinical Gradient Header */}
              <div className="bg-gradient-to-r from-[#073B3A] via-[#09494C] to-[#0D3B55] px-4 py-3.5 text-white">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                      <MessageSquare className="h-4 w-4 text-emerald-200" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold tracking-tight">
                          PADA Messenger
                        </h3>
                        {totalUnread > 0 && (
                          <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 text-[10px] font-extrabold text-[#073B3A]">
                            {totalUnread}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-emerald-100/80">
                        {showNewChat
                          ? "Select a patient or staff member"
                          : isStaff
                            ? "Patients & clinic staff"
                            : "Clinic secretary support"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => setShowNewChat((v) => !v)}
                        title={showNewChat ? "Back to chats" : "New message"}
                        className={`rounded-full p-1.5 transition ${
                          showNewChat
                            ? "bg-white text-[#073B3A]"
                            : "bg-white/15 text-white hover:bg-white/25"
                        }`}
                      >
                        {showNewChat ? (
                          <ArrowLeft className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <Link
                      href="/dashboard/messages"
                      onClick={() => setOpen(false)}
                      title="Open full page"
                      className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/25"
                    >
                      <span>Full</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-full p-1.5 text-emerald-100/80 transition hover:bg-white/15 hover:text-white"
                      aria-label="Close messages"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="space-y-2 border-b border-[#EAF2F6] bg-[#F8FBFD] px-3.5 py-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6B8794]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      showNewChat
                        ? "Search patients or staff..."
                        : "Search conversations..."
                    }
                    className="w-full rounded-xl border border-[#D5E4EB] bg-white py-1.5 pr-3 pl-8 text-xs text-[#0D3B55] placeholder-[#7A94A0] focus:border-[#073B3A] focus:outline-none"
                  />
                </div>

                {!showNewChat && isStaff && (
                  <div className="flex gap-1">
                    {(
                      [
                        { key: "all", label: "All" },
                        { key: "patients", label: "Patients" },
                        { key: "staff", label: "Staff" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setFilterTab(t.key)}
                        className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                          filterTab === t.key
                            ? "bg-[#073B3A] text-white shadow-2xs"
                            : "bg-white text-[#567483] hover:bg-[#EAF2F6]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Body: Error / New Chat Contacts / Conversation List */}
              <div className="flex-1 overflow-y-auto divide-y divide-[#F0F6F9]">
                {apiError ? (
                  <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                      <AlertCircle className="h-5 w-5" />
                    </div>
                    <p className="mt-2.5 text-xs font-bold text-[#0D3B55]">
                      Messenger setup required
                    </p>
                    <p className="mt-1 text-[11px] text-[#6B8794]">
                      {apiError}
                    </p>
                  </div>
                ) : showNewChat && isStaff ? (
                  filteredContacts.length === 0 ? (
                    <div className="px-6 py-10 text-center text-xs text-[#6B8794]">
                      No matching contacts found.
                    </div>
                  ) : (
                    filteredContacts.map((contact) => {
                      const online = isUserOnline(
                        contact.last_seen_at,
                        onlineUserIds,
                        contact.id
                      );
                      const roleTag = hasSuperAdminAccess({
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
                          onClick={() => handleStartChat(contact.id)}
                          className="flex w-full items-center justify-between gap-2.5 px-4 py-2.5 text-left transition hover:bg-[#F3FAFF]"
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
                              <p className="truncate text-[10px] text-[#6B8794]">
                                {roleTag} ·{" "}
                                {formatLastSeen(contact.last_seen_at, online)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg bg-[#E6F4F1] px-2 py-1 text-[10px] font-bold text-[#073B3A]">
                            Chat
                          </span>
                        </button>
                      );
                    })
                  )
                ) : loading ? (
                  <div className="flex items-center justify-center py-12 text-xs text-[#6B8794]">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading conversations...
                  </div>
                ) : filteredConversations.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F4F1] text-[#073B3A]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <p className="mt-3 text-xs font-bold text-[#0D3B55]">
                      No conversations yet
                    </p>
                    <p className="mt-1 text-[11px] text-[#6B8794]">
                      {isStaff
                        ? "Start a conversation with any patient or clinic staff member."
                        : "Tap below to message our clinic secretary staff."}
                    </p>
                    {isStaff ? (
                      <button
                        type="button"
                        onClick={() => setShowNewChat(true)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0A4E4D]"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Message Patient or Staff</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fetchConversations(true)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#073B3A] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0A4E4D]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Message Clinic Staff</span>
                      </button>
                    )}
                  </div>
                ) : (
                  filteredConversations.map((conv) => {
                    const online = isPeerOnline(conv);
                    const roleBadge =
                      conv.type === "staff_direct"
                        ? hasSuperAdminAccess({
                            role: conv.peer.role,
                            has_admin_access: conv.peer.has_admin_access,
                          })
                          ? "Admin"
                          : "Secretary"
                        : isStaff
                          ? "Patient"
                          : null;

                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => {
                          switchConversation(conv.id);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#F3FAFF]"
                      >
                        <MessengerAvatar
                          name={conv.peer.full_name}
                          avatarUrl={conv.peer.avatar_url}
                          isOnline={online}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="truncate text-xs font-bold text-[#0D1E24]">
                                {conv.peer.full_name}
                              </p>
                              {roleBadge && (
                                <span className="shrink-0 rounded-md bg-[#E6F4F1] px-1.5 py-0.5 text-[9px] font-bold text-[#073B3A]">
                                  {roleBadge}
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
                              {conv.last_message_preview || "Start chatting"}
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

              {/* Footer CTA */}
              <div className="border-t border-[#EAF2F6] bg-[#F8FBFD] p-3">
                <Link
                  href="/dashboard/messages"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#073B3A] py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A4E4D]"
                >
                  <span>Open Full Messenger</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </>
          ) : (
            <>
              {/* Compact Thread Header */}
              <div className="flex items-center justify-between bg-gradient-to-r from-[#073B3A] to-[#0D3B55] px-3 py-2.5 text-white">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => switchConversation(null)}
                    className="rounded-full p-1.5 text-emerald-100 hover:bg-white/15"
                    aria-label="Back"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <MessengerAvatar
                    name={selectedConv.peer.full_name}
                    avatarUrl={selectedConv.peer.avatar_url}
                    isOnline={isPeerOnline(selectedConv)}
                    size="sm"
                    variant="dark"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {selectedConv.peer.full_name}
                    </p>
                    <p className="truncate text-[10px] text-emerald-100/85">
                      {formatLastSeen(
                        selectedConv.peer.last_seen_at,
                        isPeerOnline(selectedConv)
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    href={`/dashboard/messages?chat=${selectedConv.id}`}
                    onClick={() => setOpen(false)}
                    title="Open in full Messenger"
                    className="rounded-full p-1.5 text-emerald-100 hover:bg-white/15"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-full p-1.5 text-emerald-100 hover:bg-white/15"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Compact Messages */}
              <div className="flex-1 overflow-y-auto bg-[#F4F9FB] px-3 py-3 space-y-3">
                {loadingMsgs ? (
                  <div className="flex h-full items-center justify-center text-xs text-[#6B8794]">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-center text-xs text-[#6B8794]">
                    Send a message or file to start chatting.
                  </div>
                ) : (
                  messages.map((m, idx) => (
                    <div key={m.id}>
                      <MessageBubble
                        message={m}
                        isOwn={m.sender_id === profile.id}
                      />
                      <SeenReceiptRow
                        seenBy={seenByMessageId.get(m.id) ?? []}
                        isLatestOwnMessage={
                          idx === messages.length - 1 &&
                          m.sender_id === profile.id
                        }
                        isDelivered={
                          isPeerOnline(selectedConv) ||
                          Boolean(selectedConv.peer.last_seen_at)
                        }
                      />
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {pendingFile && (
                <div className="flex items-center justify-between border-t border-[#EAF2F6] bg-[#EFF7F9] px-3 py-1.5 text-xs">
                  <span className="flex items-center gap-1.5 truncate text-[#0D3B55]">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#073B3A]" />
                    <span className="truncate">{pendingFile.attachment_name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingFile(null)}
                    className="text-[#6B8794] hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Compact Composer */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-1.5 border-t border-[#EAF2F6] bg-white px-3 py-2.5"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadFile(file);
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach file or photo"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#567483] hover:bg-[#E6F4F1] hover:text-[#073B3A]"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 rounded-full border border-[#D5E4EB] bg-[#F8FBFD] px-3 py-1.5 text-xs text-[#0D1E24] focus:border-[#073B3A] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={
                    sending || uploading || (!draft.trim() && !pendingFile)
                  }
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#073B3A] text-white hover:bg-[#0A4E4D] disabled:opacity-45"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={handleOpenPopup}
        aria-label={open ? "Close Messenger" : "Open Messenger"}
        className="relative flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-[#073B3A] to-[#0D3B55] text-white shadow-[0_10px_25px_rgba(7,59,58,0.35)] transition hover:scale-105"
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <MessageSquare className="h-5 w-5" />
        )}
        {!open && totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 px-1 text-[10px] font-bold text-white">
            {totalUnread > 9 ? "9+" : totalUnread}
          </span>
        )}
      </button>
    </div>
  );
}
