import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "PodPricer — Etsy & Shopify Print-on-Demand Pricing Calculator",
  description:
    "Instantly calculate your recommended selling price, profit per sale, break-even price, and actual margin for Etsy and Shopify print-on-demand products.",
  keywords: ["etsy pricing", "shopify pricing", "print on demand", "pod calculator", "etsy fees", "profit calculator"],
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased`}>{children}</body>
    </html>
  );
}
