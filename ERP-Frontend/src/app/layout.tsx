import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { SaveToaster } from "@/components/admin/toast";
import { TableCustomizer } from "@/components/admin/table-customizer";
import { DialogHost } from "@/components/admin/dialog";
import { IdleSignOut } from "@/components/idle-sign-out";
import { BrandTheme } from "@/components/brand-theme";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "My Class Assist | Educational Management System ERP",
  description: "Unified Educational Management System & Multi-Campus ERP - My Class Assist (MCA)",
  // Google asks for a square icon in multiples of 48 px, linked from every page and reachable without signing in
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon-48.png", type: "image/png", sizes: "48x48" }, { url: "/icon-192.png", type: "image/png", sizes: "192x192" }, { url: "/mca-favicon.svg", type: "image/svg+xml" }],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plusJakartaSans.className}>
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        {children}
        <SaveToaster />
        <TableCustomizer />
        <DialogHost />
        <IdleSignOut />
        <BrandTheme />
      </body>
    </html>
  );
}
