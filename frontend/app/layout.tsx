import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SystemInitLoader } from "@/components/navigation/SystemInitLoader";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SatQuery",
    template: "%s — SatQuery",
  },
  description:
    "An Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis through Text Queries.",
  keywords: [
    "satellite imagery",
    "remote sensing",
    "VQA",
    "change detection",
    "multimodal AI",
    "geospatial analysis",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <TooltipProvider delay={300}>
          <SystemInitLoader>{children}</SystemInitLoader>
        </TooltipProvider>
      </body>
    </html>
  );
}
