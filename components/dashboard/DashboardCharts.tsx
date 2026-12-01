interface BarSeriesItem {
  label: string;
  primary: number;
  secondary?: number;
}

export function WeeklyBarChart({
  title,
  primaryLabel,
  secondaryLabel,
  data,
}: {
  title: string;
  primaryLabel: string;
  secondaryLabel?: string;
  data: BarSeriesItem[];
}) {
  const maxVal = Math.max(
    1,
    ...data.map((d) => d.primary + (d.secondary ?? 0))
  );

  return (
    <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#0D3B55]">{title}</h3>
        <div className="flex items-center gap-3 text-[11px] text-[#587482]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#138A72]" />
            {primaryLabel}
          </span>
          {secondaryLabel && (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5DA]" />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      <div className="flex h-36 items-end justify-between gap-2 pt-2">
        {data.map((item) => {
          const primaryPct = Math.round((item.primary / maxVal) * 100);
          const secondaryPct = Math.round(
            ((item.secondary ?? 0) / maxVal) * 100
          );
          return (
            <div
              key={item.label}
              className="flex flex-1 flex-col items-center gap-1.5"
            >
              <div className="flex h-28 w-full max-w-[22px] flex-col justify-end overflow-hidden rounded-t-md bg-[#F1F5F7]">
                {secondaryPct > 0 && (
                  <div
                    className="w-full bg-[#CBD5DA] transition-all"
                    style={{ height: `${secondaryPct}%` }}
                  />
                )}
                <div
                  className="w-full rounded-t-sm bg-[#138A72] transition-all"
                  style={{ height: `${Math.max(primaryPct, item.primary > 0 ? 8 : 0)}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-[#6B8794]">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SmoothTrendChart({
  title,
  points,
}: {
  title: string;
  points: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const width = 280;
  const height = 105;
  const padX = 12;
  const padY = 12;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - (p.value / max) * (height - padY * 2);
    return { x, y, ...p };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#0D3B55]">{title}</h3>
        <span className="rounded-full bg-[#E6F7EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#138A72]">
          7-Day Trend
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-32 w-full overflow-visible"
        aria-label={title}
      >
        <path
          d={pathD}
          fill="none"
          stroke="#138A72"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c) => (
          <g key={c.label}>
            <circle
              cx={c.x}
              cy={c.y}
              r="3.5"
              fill="#FFFFFF"
              stroke="#138A72"
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>

      <div className="mt-1 flex justify-between px-1">
        {points.map((p) => (
          <span key={p.label} className="text-[11px] font-medium text-[#6B8794]">
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutOverviewCard({
  title,
  centerLabel = "Total",
  slices,
}: {
  title: string;
  centerLabel?: string;
  slices: DonutSlice[];
}) {
  const total = slices.reduce((acc, s) => acc + s.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="rounded-2xl border border-[#E3ECEF] bg-white p-5 shadow-2xs">
      <h3 className="mb-4 text-sm font-bold text-[#0D3B55]">{title}</h3>

      <div className="flex items-center justify-center">
        <div className="relative flex h-36 w-36 items-center justify-center">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#EEF4F7"
              strokeWidth="14"
            />
            {total > 0 &&
              slices.map((slice) => {
                if (slice.value <= 0) return null;
                const dash = (slice.value / total) * circumference;
                const offset = -(cumulative / total) * circumference;
                cumulative += slice.value;

                return (
                  <circle
                    key={slice.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="14"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                  />
                );
              })}
          </svg>
          <div className="absolute text-center">
            <p className="text-xl font-bold text-[#0D3B55]">{total}</p>
            <p className="text-[11px] text-[#6B8794]">{centerLabel}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {slices.map((slice) => (
          <div
            key={slice.label}
            className="flex items-center justify-between rounded-lg bg-[#F7FAFC] px-2.5 py-1.5 text-xs"
          >
            <span className="flex items-center gap-1.5 text-[#355362]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: slice.color }}
              />
              <span className="truncate">{slice.label}</span>
            </span>
            <span className="font-bold text-[#0D3B55]">{slice.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
