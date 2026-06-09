import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Purple Olive AI Receptionist",
  description: "AI receptionist and booking dashboard for Purple Olive Liverpool.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
