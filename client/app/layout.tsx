import type { Metadata } from "next";
import "./globals.scss";

export const metadata: Metadata = {
  title: "שיחת וידאו - WebRTC",
  description: "אפליקציית שיחות וידאו מבוססת WebRTC",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
