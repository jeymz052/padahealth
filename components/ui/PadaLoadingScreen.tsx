import Image from "next/image";

export default function PadaLoadingScreen({
  label = "Loading your workspace...",
}: {
  label?: string;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#F4F7F8] via-[#ECF6F4] to-[#E6F2F5] px-4">
      <div className="flex flex-col items-center">
        <div className="relative flex h-20 w-20 items-center justify-center">
          {/* Outer spinning ring */}
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border-[3px] border-[#138A72]/20 border-t-[#138A72]"
          />
          {/* Inner logo */}
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl p-2">
            <Image
              src="/images/padahealthlogo.png"
              alt="PADA Health"
              width={40}
              height={40}
              priority
              className="h-9 w-9 object-contain"
            />
          </div>
        </div>

        <p className="mt-5 text-sm font-bold tracking-tight text-[#0D3B55]">
          PADA Health
        </p>
        <p className="mt-1 text-xs font-medium text-[#5A7684]">{label}</p>

        {/* Subtle animated dots */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#138A72] [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#138A72] [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#138A72]" />
        </div>
      </div>
    </div>
  );
}
