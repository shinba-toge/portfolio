import type { Metadata } from "next";
import "@fontsource/anton/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "SHIMBA TOGE | Product Engineer",
  description:
    "速くつくる。深く考える。Web・モバイル開発とAI駆動開発のポートフォリオ。",
  robots: { index: false, follow: false },
  openGraph: {
    title: "SHIMBA TOGE | Product Engineer",
    description: "速くつくる。深く考える。",
    locale: "ja_JP",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
