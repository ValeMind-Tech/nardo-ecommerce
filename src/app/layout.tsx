import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import "./mare.css";
import { readSettings } from "@/lib/db";

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-figtree",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { store } = readSettings();
  return {
    title: store.name,
    description: `Catálogo oficial do ${store.name} em ${store.city}, com pedido rápido no WhatsApp.`,
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${figtree.variable} ${bricolage.variable}`}>
      <body className="flex min-h-screen flex-col text-mk-ink">{children}</body>
    </html>
  );
}
