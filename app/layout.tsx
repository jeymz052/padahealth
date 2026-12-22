import type { Metadata } from "next";
import { Suspense } from "react";
import MetaPixel from "@/components/analytics/MetaPixel";
import "./globals.css";

export const metadata: Metadata = {
  title: "PADA Health | Healthcare, Within Reach.",
  description:
    "24/7 online and clinic medical consultations in the Philippines. Book General Physicians, Specialists, and verified Medical Certificates.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="min-h-full flex flex-col bg-[#F3FAFF] text-[#0D1E24] font-[family-name:var(--font-manrope)]"
        suppressHydrationWarning
      >
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
