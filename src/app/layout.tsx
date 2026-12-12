import type { Metadata } from "next";
import { Geist, Victor_Mono } from "next/font/google";

import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const victor = Victor_Mono({ variable: "--font-victor", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3020"),
  title: "Vigía · Contratación en Chocó después del terremoto",
  description:
    "Los contratos públicos firmados en Chocó desde el terremoto, traídos de SECOP con Croma y analizados en ClickHouse.",
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${geist.variable} ${victor.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
