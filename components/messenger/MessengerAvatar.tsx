"use client";

import { getInitials } from "@/lib/messenger/formatters";

interface MessengerAvatarProps {
  name: string;
  avatarUrl?: string | null;
  isOnline?: boolean;
  showStatus?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "teal";
}

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-11 w-11 text-sm",
};

const DOT_CLASSES = {
  sm: "h-2.5 w-2.5 border-[1.5px]",
  md: "h-3 w-3 border-2",
  lg: "h-3 w-3 border-2",
};

export default function MessengerAvatar({
  name,
  avatarUrl,
  isOnline = false,
  showStatus = true,
  size = "md",
  variant = "teal",
}: MessengerAvatarProps) {
  const bgClass =
    variant === "dark"
      ? "bg-[#0D1E24] text-white"
      : "bg-[#073B3A] text-white";

  return (
    <div className="relative inline-flex shrink-0">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={name}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover ring-1 ring-black/5`}
        />
      ) : (
        <div
          className={`${SIZE_CLASSES[size]} ${bgClass} flex items-center justify-center rounded-full font-bold tracking-tight`}
        >
          {getInitials(name)}
        </div>
      )}
      {showStatus && (
        <span
          title={isOnline ? "Online" : "Offline"}
          className={`absolute right-0 bottom-0 rounded-full border-white ${DOT_CLASSES[size]} ${
            isOnline ? "bg-emerald-500" : "bg-slate-300"
          }`}
        />
      )}
    </div>
  );
}
