import type { Metadata } from "next";
import { Geist, Victor_Mono } from "next/font/google";

import { DemoSession } from "@/components/demo-session";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const victor = Victor_Mono({ variable: "--font-victor", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3020"),
  title: "Vigía · Contratación de emergencia en Chocó",
  description:
    "Explora expedientes de contratación pública en Chocó y verifica qué evidencia existe sobre sus pagos y su relación con la emergencia.",
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${geist.variable} ${victor.variable} font-sans antialiased`}><DemoSession>{children}</DemoSession></body>
    </html>
  );
}
