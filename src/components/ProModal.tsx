"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BellRing,
  Check,
  ExternalLink,
  Loader2,
  MessageCircle,
  Sparkles,
  X,
} from "lucide-react";
import {
  buildProAlertMessage,
  buildWhatsAppUrl,
  MONETIZATION_CONFIG,
} from "@/lib/monetization";
import {
  backdropVariants,
  EASE_SMOOTH,
  SPRING_SNAPPY,
  TWEEN_FAST,
} from "@/lib/motion";

interface ProModalProps {
  open: boolean;
  defaultKeywords?: string;
  defaultCity?: string;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

const PRO_PERKS = [
  "Alert WhatsApp instan saat lot baru tayang",
  "Pantau kata kunci & kota incaran 24/7",
  "Pengingat H-2 batas setor uang jaminan",
  "Watchlist & unduh CSV tanpa batas",
];

export function ProModal({
  open,
  defaultKeywords = "",
  defaultCity = "",
  onClose,
  onSuccess,
}: ProModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [keywords, setKeywords] = useState(defaultKeywords || "kabel, genset, tembaga");
  const [city, setCity] = useState(defaultCity);
  const [maxBudget, setMaxBudget] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<
    "mayar_api" | "mayar_link" | "manual_pending" | null
  >(null);

  useEffect(() => {
    if (open) {
      setKeywords(defaultKeywords.trim() || "kabel, genset, tembaga");
      setCity(defaultCity.trim());
      setError(null);
      setSubmitted(false);
      setPaymentUrl(null);
      setCheckoutMode(null);
    }
  }, [open, defaultKeywords, defaultCity]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/mayar/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          whatsapp,
          keywords,
          city,
          maxBudget,
          plan: "pro_monthly",
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        mode?: "mayar_api" | "mayar_link" | "manual_pending";
        paymentUrl?: string | null;
      };
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses pendaftaran");
      }
      setPaymentUrl(json.paymentUrl ?? null);
      setCheckoutMode(json.mode ?? "manual_pending");
      setSubmitted(true);
      onSuccess?.(
        json.paymentUrl
          ? "Link pembayaran Mayar siap"
          : "Permintaan Alert WA tercatat"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setSubmitting(false);
    }
  };

  const waCheckoutUrl = buildWhatsAppUrl(
    buildProAlertMessage({ name, whatsapp, keywords, city, maxBudget })
  );
  const activePaymentUrl = paymentUrl || MONETIZATION_CONFIG.proCheckoutUrl || null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pro-modal-root"
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
        >
          <motion.div
            variants={backdropVariants}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-stone-950/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 16,
              scale: 0.97,
              transition: { duration: 0.18, ease: EASE_SMOOTH },
            }}
            transition={SPRING_SNAPPY}
            className="relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 bg-[#FAF7F5] px-5 py-4">
              <div>
                <span className="inline-flex items-center gap-1 rounded-md bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-800">
                  <Sparkles className="h-3 w-3" />
                  Sedut Pro · {MONETIZATION_CONFIG.proPriceLabel}/bln
                </span>
                <h2 className="mt-1.5 text-base font-bold text-stone-900">
                  Alert Lelang WhatsApp
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Notifikasi otomatis begitu lot incaran tayang di 5 portal.
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06, rotate: 90 }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
                onClick={onClose}
                aria-label="Tutup"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 hover:text-stone-900"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Perks */}
              <ul className="grid grid-cols-1 gap-1.5 rounded-xl border border-orange-200/70 bg-orange-50/50 p-3.5 text-xs text-stone-800">
                {PRO_PERKS.map((perk) => (
                  <li key={perk} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-orange-600" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <AnimatePresence mode="wait">
                {submitted ? (
                  <motion.div
                    key="pro-success"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={TWEEN_FAST}
                    className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center"
                  >
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-stone-900">
                        {activePaymentUrl ? "Invoice Mayar Siap" : "Pendaftaran Diterima"}
                      </h3>
                      <p className="mt-1 text-xs text-stone-600">
                        {activePaymentUrl ? (
                          <>
                            Selesaikan pembayaran{" "}
                            <strong>{MONETIZATION_CONFIG.proPriceLabel}</strong> untuk
                            mengaktifkan radar <strong>{keywords}</strong>.
                          </>
                        ) : (
                          <>
                            Radar untuk <strong>{keywords}</strong> sudah tercatat.
                            Aktivasi pembayaran Mayar segera dikirim ke WhatsApp kamu.
                          </>
                        )}
                      </p>
                    </div>
                    <div className="space-y-2">
                      {activePaymentUrl && (
                        <motion.a
                          href={activePaymentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_SNAPPY}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-orange-700"
                        >
                          Bayar di Mayar (QRIS / VA)
                          <ExternalLink className="h-3.5 w-3.5" />
                        </motion.a>
                      )}
                      {waCheckoutUrl && (
                        <motion.a
                          href={waCheckoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_SNAPPY}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                            activePaymentUrl
                              ? "border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                              : "bg-orange-600 text-white hover:bg-orange-700"
                          }`}
                        >
                          <MessageCircle className="h-4 w-4" />
                          Konfirmasi via WhatsApp
                        </motion.a>
                      )}
                    </div>
                    {checkoutMode === "mayar_api" && (
                      <p className="text-[11px] text-stone-500">
                        Bukti pembayaran & aktivasi otomatis terkirim ke {email}.
                      </p>
                    )}
                  </motion.div>
                ) : (
                  <motion.form
                    key="pro-form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onSubmit={handleSubmit}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700">
                          Nama / Usaha
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Contoh: Budi / CV Jaya"
                          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700">
                          Nomor WhatsApp
                        </label>
                        <input
                          type="tel"
                          required
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          placeholder="0812xxxxxxxx"
                          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700">
                        Email Aktif
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700">
                        Kata Kunci Incaran
                      </label>
                      <input
                        type="text"
                        required
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        placeholder="kabel, genset, tembaga, trafo"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700">
                          Target Kota (opsional)
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Semua / Jawa Timur"
                          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700">
                          Budget Maks (opsional)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={5000000}
                          value={maxBudget}
                          onChange={(e) => setMaxBudget(e.target.value)}
                          placeholder="100000000"
                          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs tabular-nums text-stone-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {error && (
                      <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                        {error}
                      </p>
                    )}

                    <motion.button
                      type="submit"
                      disabled={submitting}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_SNAPPY}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-orange-700 disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <BellRing className="h-4 w-4" />
                      )}
                      Lanjut ke Pembayaran
                    </motion.button>
                    <p className="text-center text-[11px] text-stone-400">
                      Pembayaran aman via Mayar · QRIS, Virtual Account & E-Wallet
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
