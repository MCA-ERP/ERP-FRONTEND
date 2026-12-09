import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { SaveToaster } from "@/components/admin/toast";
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
  icons: {
    icon: "/mca-mark.svg",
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
        <IdleSignOut />
        <BrandTheme />
      </body>
    </html>
  );
}
