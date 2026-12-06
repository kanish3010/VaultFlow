import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { FinanceProvider } from "@/context/FinanceContext";
import { PwaRegistrar } from "@/components/PwaRegistrar";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "VaultFlow — Personal Money & Wealth Tracker",
  description:
    "Track personal money flow, incomes, expenses, Bank FDs, and Gold holdings with cloud sync across web and mobile.",
  manifest: `${basePath}/manifest.webmanifest`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VaultFlow",
  },
  icons: {
    icon: `${basePath}/icon.svg?v=2`,
    apple: `${basePath}/icon.svg?v=2`,
  },
};

export const viewport: Viewport = {
  themeColor: "#F8F9FA",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="font-sans bg-canvas text-ink min-h-screen selection:bg-accent-pale selection:text-ink">
        <FinanceProvider>
          <PwaRegistrar />
          {children}
        </FinanceProvider>
      </body>
    </html>
  );
}
