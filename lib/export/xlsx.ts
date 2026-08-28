import type { Transaction, Category, Wallet } from "@/types";

interface ExportContext {
  categories: Category[];
  wallets: Wallet[];
  members: { id: string; name: string }[];
  currentUserId: string | null;
  walletName?: string; // nama akun aktif, ditulis di judul sheet
}

const HEADERS = ["Tanggal", "Tipe", "Kategori", "Nominal", "Catatan", "Dicatat oleh"];

/**
 * Export ke .xlsx (Excel asli, bukan CSV mentah) — dipilih setelah CSV
 * dirasa kurang profesional. SheetJS ("xlsx" package) murni JS, jalan
 * 100% di browser (gak butuh server), dan di-lazy-load pas tombol
 * export beneran ditekan (dynamic import) biar gak nambah ukuran
 * bundle awal PWA sama sekali buat orang yang gak pernah export.
 */
export async function exportTransactionsToXlsx(
  transactions: Transaction[],
  ctx: ExportContext,
  filename: string
): Promise<void> {
  const XLSX = await import("xlsx");

  let totalIncome = 0;
  let totalExpense = 0;

  const rows = transactions.map((tx) => {
    const category = ctx.categories.find((c) => c.id === tx.category_id);
    const memberName =
      tx.user_id === ctx.currentUserId
        ? "Kamu"
        : (ctx.members.find((m) => m.id === tx.user_id)?.name ?? "?");

    if (tx.type === "income") totalIncome += tx.amount;
    else totalExpense += tx.amount;

    return [
      tx.date,
      tx.type === "income" ? "Pemasukan" : "Pengeluaran",
      category?.name ?? "-",
      tx.amount,
      tx.note ?? "",
      memberName,
    ];
  });

  const titleRow = [ctx.walletName ? `Money Tracker — ${ctx.walletName}` : "Money Tracker"];
  const emptyRow: string[] = [];
  const summaryRows = [
    ["Total Pemasukan", "", "", totalIncome],
    ["Total Pengeluaran", "", "", totalExpense],
    ["Saldo", "", "", totalIncome - totalExpense],
  ];

  const sheetData = [titleRow, emptyRow, HEADERS, ...rows, emptyRow, ...summaryRows];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  // Lebar kolom disesuaikan biar gak kepotong pas dibuka
  ws["!cols"] = [
    { wch: 12 }, // Tanggal
    { wch: 12 }, // Tipe
    { wch: 16 }, // Kategori
    { wch: 14 }, // Nominal
    { wch: 28 }, // Catatan
    { wch: 14 }, // Dicatat oleh
  ];

  // Merge judul di baris 1 biar keliatan kayak header laporan, bukan
  // cuma baris data biasa
  ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];

  // Format angka jadi Rupiah beneran (bukan cuma teks angka) buat
  // kolom Nominal — baris data (mulai baris ke-4, index 3) sampai
  // baris summary di akhir
  const amountColIndex = 3;
  const dataStartRow = 3; // setelah title(0), empty(1), header(2)
  const totalRows = sheetData.length;
  for (let r = dataStartRow; r < totalRows; r++) {
    const cellRef = XLSX.utils.encode_cell({ r, c: amountColIndex });
    const cell = ws[cellRef];
    if (cell && typeof cell.v === "number") {
      cell.z = '"Rp"#,##0';
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Transaksi");
  XLSX.writeFile(wb, filename);
}
