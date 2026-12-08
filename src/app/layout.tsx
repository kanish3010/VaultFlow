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
    icon: `${basePath}/icon.svg?v=14`,
    apple: `${basePath}/icon.svg?v=14`,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

const themeInitScript = `
  (function() {
    try {
      var saved = localStorage.getItem('vaultflow_theme');
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      var theme = saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light');
      document.documentElement.setAttribute('data-theme', theme);
    } catch (e) {}
  })();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="font-sans bg-canvas text-ink min-h-screen selection:bg-accent-pale selection:text-ink">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <FinanceProvider>
          <PwaRegistrar />
          {children}
        </FinanceProvider>
      </body>
    </html>
  );
}
