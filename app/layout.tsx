import type { Metadata } from "next";
import { Inter, Source_Code_Pro } from "next/font/google";
import { ICON_FONT_HREF } from "@/components/ui/icon";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sourceCodePro = Source_Code_Pro({
  variable: "--font-source-code-pro",
  subsets: ["latin"],
  weight: "500",
});

export const metadata: Metadata = {
  title: {
    default: "Centro Médico Quirúrgico Ángeles",
    template: "%s — Ángeles",
  },
  description: "Panel de gestión del Centro Médico Quirúrgico Ángeles.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${inter.variable} ${sourceCodePro.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href={ICON_FONT_HREF} />
      </head>
      <body className="min-h-full bg-surface font-sans text-on-surface">
        {children}
      </body>
    </html>
  );
}
