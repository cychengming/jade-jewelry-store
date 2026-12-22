import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";

export const metadata: Metadata = {
  title: "YUEXI ATELIER | Fine Natural Jade & Heirloom Jewelry",
  description:
    "Bilingual natural Grade-A Burmese jadeite and Hetian white jade storefront serving Southeast Asia with narrated intro videos, authenticity certificates, and Airwallex Hosted Checkout (PayNow, SEA wallets, Alipay+, WeChat Pay & cards).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Noto+Sans+SC:wght@300;400;500;600&family=Noto+Serif+SC:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        style={
          {
            "--font-cormorant": '"Cormorant Garamond"',
            "--font-jakarta": '"Plus Jakarta Sans"',
            "--font-noto-serif-sc": '"Noto Serif SC"',
            "--font-noto-sans-sc": '"Noto Sans SC"',
          } as React.CSSProperties
        }
        className="min-h-screen antialiased selection:bg-jade-900 selection:text-alabaster"
      >
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
