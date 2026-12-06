import type { FinanceState, Transaction } from "@/types/finance";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTransactionsToCsv(transactions: Transaction[]) {
  const header = ["Date", "Title", "Type", "Category", "Amount", "Currency", "Notes"];
  const escape = (val: string) => `"${val.replaceAll('"', '""')}"`;

  const rows = transactions.map((tx) =>
    [
      tx.occurredOn,
      escape(tx.title),
      tx.flowType,
      escape(tx.categoryName),
      tx.amount.toString(),
      tx.currency,
      escape(tx.notes ?? ""),
    ].join(",")
  );

  const csv = [header.join(","), ...rows].join("\n");
  triggerDownload(
    `vaultflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
    csv,
    "text/csv;charset=utf-8;"
  );
}

export function exportFullBackupJson(state: FinanceState) {
  const payload = JSON.stringify(state, null, 2);
  triggerDownload(
    `vaultflow-backup-${new Date().toISOString().slice(0, 10)}.json`,
    payload,
    "application/json;charset=utf-8;"
  );
}
