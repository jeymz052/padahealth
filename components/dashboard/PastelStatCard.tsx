import type { ReactNode } from "react";

export type PastelTone = "blue" | "pink" | "green" | "peach";

const TONE_CLASSES: Record<
  PastelTone,
  { card: string; iconBg: string; badge: string }
> = {
  blue: {
    card: "bg-[#E7F3FF] border-[#D3E7FC]",
    iconBg: "bg-white/80 text-[#1B6CA8]",
    badge: "bg-white/80 text-[#1B6CA8]",
  },
  pink: {
    card: "bg-[#FCEEF7] border-[#F6DCEF]",
    iconBg: "bg-white/80 text-[#A83279]",
    badge: "bg-white/80 text-[#A83279]",
  },
  green: {
    card: "bg-[#E6F7EE] border-[#CBEEDB]",
    iconBg: "bg-white/80 text-[#158058]",
    badge: "bg-white/80 text-[#158058]",
  },
  peach: {
    card: "bg-[#FFF3E3] border-[#FBE3C6]",
    iconBg: "bg-white/80 text-[#B86318]",
    badge: "bg-white/80 text-[#B86318]",
  },
};

interface PastelStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  tone: PastelTone;
  icon: ReactNode;
}

export default function PastelStatCard({
  title,
  value,
  subtitle,
  tone,
  icon,
}: PastelStatCardProps) {
  const styles = TONE_CLASSES[tone];

  return (
    <div
      className={`rounded-2xl border p-4 shadow-2xs transition hover:-translate-y-0.5 ${styles.card}`}
    >
      <div className="mb-3 flex items-center justify-between">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl ${styles.iconBg}`}
        >
          {icon}
        </div>
        {subtitle && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}
          >
            {subtitle}
          </span>
        )}
      </div>
      <p className="text-xs font-medium text-[#4A6572]">{title}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-[#0D3B55]">
        {value}
      </p>
    </div>
  );
}
