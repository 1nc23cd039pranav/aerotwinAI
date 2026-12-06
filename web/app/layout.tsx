import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AeroTwin AI — Real-Time UAV Engine Digital Twin",
  description: "Physics-informed Digital Twin & Fault Prediction System for MALE UAV Piston Engines",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#05080f] text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
        {children}
      </body>
    </html>
  );
}
