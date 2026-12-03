export default function PaymentMethodLogo({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md";
}) {
  const lower = name.toLowerCase();
  const boxClass =
    size === "sm" ? "h-7 w-12 px-1.5 py-1" : "h-9 w-14 px-1.5 py-1";

  if (lower.includes("gcash")) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white shadow-2xs ${boxClass}`}
      >
        <img
          src="/images/payments/gcash.png"
          alt="GCash"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (lower.includes("maya")) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white shadow-2xs ${boxClass}`}
      >
        <img
          src="/images/payments/maya.jpg"
          alt="Maya"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (lower.includes("bpi")) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white shadow-2xs ${boxClass}`}
      >
        <img
          src="/images/payments/bpi.png"
          alt="BPI"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#0D3B55] shadow-2xs ${boxClass}`}
      aria-hidden="true"
    >
      {name.slice(0, 4).toUpperCase()}
    </span>
  );
}
