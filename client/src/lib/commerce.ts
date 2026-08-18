export function formatMoney(cents: number) {
  return `৳${(cents / 100).toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatOrderStatus(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, character => character.toUpperCase());
}

export function statusTone(status: string) {
  if (status === "delivered" || status === "collected" || status === "approved") return "bg-emerald-100 text-emerald-800";
  if (status === "cancelled" || status === "rejected") return "bg-rose-100 text-rose-800";
  if (status === "shipped" || status === "processing") return "bg-sky-100 text-sky-800";
  return "bg-amber-100 text-amber-800";
}
