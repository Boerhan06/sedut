import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#ea580c",
};

export const metadata: Metadata = {
  title: "Sedut Lelang — Radar Lelang Kabel, PLN & Industri",
  description:
    "Agregasi real-time lot lelang kabel, kelistrikan, PLN, scrap, dan pabrik dari lelang.go.id, JBA Alat Berat, Koelak, Bank Mandiri, dan Balai Lelang Harmoni.",
  authors: [{ name: "Burhan Abdur Rahman" }],
  creator: "Burhan Abdur Rahman",
  icons: {
    icon: [{ url: "/logo.svg", type: "image/svg+xml" }],
    shortcut: ["/logo.svg"],
    apple: ["/logo.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen font-sans antialiased selection:bg-orange-100 selection:text-orange-950">
        {children}
      </body>
    </html>
  );
}
