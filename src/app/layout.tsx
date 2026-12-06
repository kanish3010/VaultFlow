import type { Metadata, Viewport } from "next";
import "./globals.css";
import { FinanceProvider } from "@/context/FinanceContext";
import { PwaRegistrar } from "@/components/PwaRegistrar";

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
    icon: `${basePath}/icon.svg`,
    apple: `${basePath}/icon.svg`,
  },
};

export const viewport: Viewport = {
  themeColor: "#F3F3F1",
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
    <html lang="en">
      <body className="font-sans bg-canvas text-ink min-h-screen selection:bg-accent-pale selection:text-ink">
        <FinanceProvider>
          <PwaRegistrar />
          {children}
        </FinanceProvider>
      </body>
    </html>
  );
}
