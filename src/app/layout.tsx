import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Evaluasi RB Tematik | Kementerian Koordinator Bidang Pangan",
  description:
    "Aplikasi Penilaian Reformasi Birokrasi Tematik Unit Kerja/Kedeputian Kementerian Koordinator Bidang Pangan",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="font-sans antialiased">
        <AppShell authEnabled={Boolean(process.env.APP_PASSWORD)}>{children}</AppShell>
      </body>
    </html>
  );
}
