import Link from "next/link";
import { VaultFlowLogo } from "@/components/VaultFlowLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
      <div className="bg-surface rounded-bento border border-border shadow-card p-8 max-w-sm w-full text-center space-y-4">
        <VaultFlowLogo className="w-12 h-12 mx-auto shadow-soft rounded-full" />
        <h1 className="text-lg font-semibold text-ink">Page not found</h1>
        <p className="text-xs text-ink-muted">
          Return to your VaultFlow personal money dashboard.
        </p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 rounded-full bg-accent text-white text-xs font-semibold hover:opacity-95 transition"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
