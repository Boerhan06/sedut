export const MONETIZATION_CONFIG = {
  /** Set NEXT_PUBLIC_WA_NUMBER in Vercel Env Vars (format: 628xxxxxxxxxx) */
  whatsappNumber: (process.env.NEXT_PUBLIC_WA_NUMBER || "").replace(/\D/g, ""),
  /** Optional Mayar / Midtrans / Xendit payment link for instant QRIS Pro checkout */
  proCheckoutUrl: process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL || "",
  proPriceMonthly: 149_000,
  proPriceLabel: "Rp 149.000",
  freeWatchlistLimit: 5,
};

export function buildWhatsAppUrl(message: string): string | null {
  const num = MONETIZATION_CONFIG.whatsappNumber;
  if (!num) return null;
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

export function buildSurveyLeadMessage(item: {
  title: string;
  sourceName: string;
  location: string;
  priceLimit: number;
  sourceUrl: string;
}): string {
  const priceText =
    item.priceLimit > 0
      ? `Rp ${item.priceLimit.toLocaleString("id-ID")}`
      : "Cek di situs";
  return [
    "Halo tim Sedut Lelang, saya butuh bantuan cek/survei/ongkir untuk lot ini:",
    "",
    `• Lot: ${item.title}`,
    `• Sumber: ${item.sourceName}`,
    `• Lokasi: ${item.location}`,
    `• Limit: ${priceText}`,
    `• Link: ${item.sourceUrl}`,
  ].join("\n");
}

export function buildProAlertMessage(input: {
  name: string;
  whatsapp: string;
  keywords: string;
  city?: string;
  maxBudget?: string;
}): string {
  return [
    "Halo Burhan, saya mau aktifkan *Sedut Lelang Pro (Alert WhatsApp)*:",
    "",
    `• Nama: ${input.name}`,
    `• WhatsApp: ${input.whatsapp}`,
    `• Kata kunci incaran: ${input.keywords}`,
    input.city ? `• Target kota: ${input.city}` : null,
    input.maxBudget ? `• Budget maks: Rp ${Number(input.maxBudget).toLocaleString("id-ID")}` : null,
    "",
    "Mohon info pembayaran QRIS / transfer untuk aktivasi.",
  ]
    .filter(Boolean)
    .join("\n");
}
