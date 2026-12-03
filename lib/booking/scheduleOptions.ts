export interface DateOption {
  value: string;
  label: string;
}

export interface TimeSlotOption {
  value: string;
  label: string;
  iso: string;
  disabled: boolean;
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function getTodayDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function generateDateOptions(days = 60, ensureDate?: string): DateOption[] {
  const options: DateOption[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = getTodayDateString();

  for (let i = 0; i < days; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const value = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const formatted = d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const label =
      i === 0
        ? `Today · ${formatted}`
        : i === 1
          ? `Tomorrow · ${formatted}`
          : formatted;

    options.push({ value, label });
  }

  if (
    ensureDate &&
    ensureDate >= todayStr &&
    !options.some((o) => o.value === ensureDate)
  ) {
    const parsed = new Date(`${ensureDate}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      options.push({
        value: ensureDate,
        label: parsed.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      });
      options.sort((a, b) => a.value.localeCompare(b.value));
    }
  }

  return options;
}

export function generate15MinSlots(dateStr: string): TimeSlotOption[] {
  const slots: TimeSlotOption[] = [];
  if (!dateStr) return slots;

  const minAllowedMs = Date.now() + 60 * 60 * 1000;

  for (let hour = 0; hour < 24; hour++) {
    for (let min = 0; min < 60; min += 15) {
      const hh = pad2(hour);
      const mm = pad2(min);
      const dt = new Date(`${dateStr}T${hh}:${mm}:00`);
      const disabled = dt.getTime() < minAllowedMs;
      const period = hour >= 12 ? "PM" : "AM";
      const h12 = hour % 12 === 0 ? 12 : hour % 12;
      slots.push({
        value: `${hh}:${mm}`,
        label: `${h12}:${mm} ${period}`,
        iso: dt.toISOString(),
        disabled,
      });
    }
  }
  return slots;
}
