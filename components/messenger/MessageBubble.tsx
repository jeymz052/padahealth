"use client";

import { Download, ExternalLink, FileText, Link2 } from "lucide-react";
import type { ChatMessageItem } from "@/lib/types/messenger";
import {
  extractUrls,
  formatFileSize,
  formatMessageTime,
} from "@/lib/messenger/formatters";
import { hasSuperAdminAccess } from "@/lib/types/dashboard";

interface MessageBubbleProps {
  message: ChatMessageItem;
  isOwn: boolean;
  onImageClick?: (url: string, name: string) => void;
}

function getRoleBadge(sender: ChatMessageItem["sender"]): string | null {
  if (!sender) return null;
  if (
    hasSuperAdminAccess({
      role: sender.role,
      has_admin_access: sender.has_admin_access,
    })
  ) {
    return "Super Admin";
  }
  if (sender.role === "secretary") return "Secretary";
  return null;
}

export default function MessageBubble({
  message,
  isOwn,
  onImageClick,
}: MessageBubbleProps) {
  const isImage = Boolean(
    message.attachment_type?.startsWith("image/") && message.signed_attachment_url
  );
  const isFile = Boolean(
    !isImage && message.attachment_url && message.signed_attachment_url
  );
  const urls = extractUrls(message.body);
  const roleBadge = !isOwn ? getRoleBadge(message.sender) : null;

  return (
    <div
      className={`flex flex-col ${isOwn ? "items-end" : "items-start"} gap-1`}
    >
      {!isOwn && message.sender && (
        <div className="flex items-center gap-1.5 px-1">
          <span className="text-[11px] font-semibold text-[#3C5C6E]">
            {message.sender.full_name}
          </span>
          {roleBadge && (
            <span className="rounded-full bg-[#E6F4F1] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#073B3A]">
              {roleBadge}
            </span>
          )}
        </div>
      )}

      <div
        className={`max-w-[82%] sm:max-w-[70%] space-y-1.5 rounded-2xl px-3.5 py-2.5 text-sm shadow-2xs ${
          isOwn
            ? "rounded-br-md bg-[#073B3A] text-white"
            : "rounded-bl-md border border-[#E2ECEF] bg-[#F4F7F8] text-[#0D1E24]"
        }`}
      >
        {isImage && message.signed_attachment_url && (
          <button
            type="button"
            onClick={() =>
              onImageClick?.(
                message.signed_attachment_url!,
                message.attachment_name || "Image"
              )
            }
            className="block overflow-hidden rounded-xl border border-black/10 focus:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={message.signed_attachment_url}
              alt={message.attachment_name || "Attachment"}
              className="max-h-64 w-auto max-w-full rounded-xl object-cover transition hover:opacity-95"
            />
          </button>
        )}

        {isFile && message.signed_attachment_url && (
          <a
            href={message.signed_attachment_url}
            target="_blank"
            rel="noopener noreferrer"
            download={message.attachment_name || undefined}
            className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition ${
              isOwn
                ? "border-white/20 bg-white/10 text-white hover:bg-white/15"
                : "border-[#DCE7EC] bg-white text-[#0D3B55] hover:bg-[#F8FAFC]"
            }`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isOwn ? "bg-white/15" : "bg-[#E6F4F1] text-[#073B3A]"
              }`}
            >
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">
                {message.attachment_name || "Attached file"}
              </p>
              {message.attachment_size ? (
                <p
                  className={`text-[10px] ${
                    isOwn ? "text-emerald-100/80" : "text-[#6B8794]"
                  }`}
                >
                  {formatFileSize(message.attachment_size)}
                </p>
              ) : null}
            </div>
            <Download className="h-4 w-4 shrink-0 opacity-80" />
          </a>
        )}

        {message.body && (
          <p className="whitespace-pre-wrap break-words leading-relaxed">
            {message.body}
          </p>
        )}

        {urls.length > 0 && (
          <div className="space-y-1 pt-0.5">
            {urls.map((url) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition ${
                  isOwn
                    ? "border-white/20 bg-white/10 text-emerald-50 hover:bg-white/15"
                    : "border-[#DCE7EC] bg-white text-[#0D3B55] hover:bg-[#F8FAFC]"
                }`}
              >
                <Link2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                <span className="truncate">{url}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
              </a>
            ))}
          </div>
        )}
      </div>

      <span className="px-1 text-[10px] text-[#7A94A0]">
        {formatMessageTime(message.created_at)}
      </span>
    </div>
  );
}
