"use client";

import { Check, CheckCheck } from "lucide-react";
import type { ChatMessageItem, ChatReadReceipt } from "@/lib/types/messenger";
import { formatMessageTime, getInitials } from "@/lib/messenger/formatters";

export function computeSeenByMessageId(
  messages: ChatMessageItem[],
  readReceipts: ChatReadReceipt[]
): Map<string, ChatReadReceipt[]> {
  const map = new Map<string, ChatReadReceipt[]>();
  if (messages.length === 0 || readReceipts.length === 0) return map;

  for (const receipt of readReceipts) {
    const readTs = new Date(receipt.last_read_at).getTime();
    if (Number.isNaN(readTs)) continue;

    // Find the furthest message in the thread that this user has seen
    let lastSeenMsgId: string | null = null;
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (new Date(m.created_at).getTime() <= readTs) {
        lastSeenMsgId = m.id;
        break;
      }
    }

    if (lastSeenMsgId) {
      const list = map.get(lastSeenMsgId) ?? [];
      list.push(receipt);
      map.set(lastSeenMsgId, list);
    }
  }

  return map;
}

interface SeenReceiptRowProps {
  seenBy: ChatReadReceipt[];
  isLatestOwnMessage: boolean;
  isDelivered: boolean;
}

export default function SeenReceiptRow({
  seenBy,
  isLatestOwnMessage,
  isDelivered,
}: SeenReceiptRowProps) {
  if (seenBy.length > 0) {
    const names = seenBy.map((r) => r.full_name).join(", ");
    const latestReadAt = seenBy
      .map((r) => r.last_read_at)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

    return (
      <div
        className="mt-1 flex items-center justify-end gap-1.5 px-1"
        title={`Seen by ${names}${latestReadAt ? ` at ${formatMessageTime(latestReadAt)}` : ""}`}
      >
        <span className="text-[10px] font-medium text-[#6B8794]">
          Seen{latestReadAt ? ` · ${formatMessageTime(latestReadAt)}` : ""}
        </span>
        <div className="flex -space-x-1">
          {seenBy.slice(0, 4).map((reader) =>
            reader.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={reader.user_id}
                src={reader.avatar_url}
                alt={reader.full_name}
                title={`Seen by ${reader.full_name}`}
                className="h-4 w-4 rounded-full border border-white object-cover shadow-2xs"
              />
            ) : (
              <span
                key={reader.user_id}
                title={`Seen by ${reader.full_name}`}
                className="flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#073B3A] text-[8px] font-bold text-white shadow-2xs"
              >
                {getInitials(reader.full_name)}
              </span>
            )
          )}
        </div>
      </div>
    );
  }

  if (isLatestOwnMessage) {
    return (
      <div className="mt-1 flex items-center justify-end gap-1 px-1 text-[10px] font-medium text-[#7A94A0]">
        {isDelivered ? (
          <>
            <CheckCheck className="h-3 w-3 text-[#073B3A]" />
            <span>Delivered</span>
          </>
        ) : (
          <>
            <Check className="h-3 w-3" />
            <span>Sent</span>
          </>
        )}
      </div>
    );
  }

  return null;
}
