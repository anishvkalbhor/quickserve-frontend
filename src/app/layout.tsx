import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const SITE_NAME = "QuickServe";
const DESCRIPTION =
  "Order food by talking. QuickServe turns your voice, in English, Hindi, Marathi or a mix, into a live order and a UPI QR checkout.";

export const metadata: Metadata = {
  title: { default: "QuickServe | Voice-first restaurant ordering", template: "%s | QuickServe" },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  icons: { icon: "/Qlogo.png" },
  openGraph: {
    title: "QuickServe | Voice-first restaurant ordering",
    description: DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f6f6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={geistSans.variable}>
      <body>{children}</body>
    </html>
  );
}
