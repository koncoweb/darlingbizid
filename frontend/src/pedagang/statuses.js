// Status flows + labels for the merchant panel.

export const PANGGILAN = {
  menunggu: { label: "Menunggu", color: "bg-amber-100 text-amber-700", actions: [["diterima", "Terima", "primary"], ["ditolak", "Tolak", "ghost"]] },
  diterima: { label: "Diterima", color: "bg-blue-100 text-blue-700", actions: [["menuju", "Menuju Lokasi", "primary"]] },
  menuju: { label: "Menuju lokasi", color: "bg-indigo-100 text-indigo-700", actions: [["tiba", "Sudah Tiba", "secondary"]] },
  tiba: { label: "Tiba", color: "bg-green-100 text-green-700", actions: [] },
  selesai: { label: "Selesai", color: "bg-green-100 text-green-700", actions: [] },
  ditolak: { label: "Ditolak", color: "bg-red-100 text-red-600", actions: [] },
  batal: { label: "Dibatalkan", color: "bg-gray-100 text-gray-500", actions: [] },
};

export const PESANAN = {
  pending: { label: "Menunggu konfirmasi", color: "bg-amber-100 text-amber-700", actions: [["dikonfirmasi", "Konfirmasi", "primary"], ["ditolak", "Tolak", "ghost"]] },
  dikonfirmasi: { label: "Dikonfirmasi", color: "bg-blue-100 text-blue-700", actions: [["diproses", "Proses", "primary"]] },
  diproses: { label: "Diproses", color: "bg-indigo-100 text-indigo-700", actions: [["selesai", "Selesai", "secondary"]] },
  selesai: { label: "Selesai", color: "bg-green-100 text-green-700", actions: [] },
  ditolak: { label: "Ditolak", color: "bg-red-100 text-red-600", actions: [] },
};

export const btnClass = (variant) =>
  variant === "primary"
    ? "bg-primary text-white"
    : variant === "secondary"
    ? "bg-secondary text-white"
    : "border border-border text-foreground";
