import type { Metadata } from "next";
import { Geist, Victor_Mono } from "next/font/google";

import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const victor = Victor_Mono({ variable: "--font-victor", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://clickhouse.usecroma.com"),
  title: "Contratación después del terremoto · Croma + ClickHouse",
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
