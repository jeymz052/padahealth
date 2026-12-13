import type { Metadata } from "next";
import { Suspense } from "react";
import { Space_Grotesk, Manrope } from "next/font/google";
import MetaPixel from "@/components/analytics/MetaPixel";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "PADA Health | Healthcare, Within Reach.",
  description:
    "24/7 online and clinic medical consultations in the Philippines. Book General Physicians, Specialists, and verified Medical Certificates.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${manrope.variable} h-full antialiased scroll-smooth`}
    >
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
