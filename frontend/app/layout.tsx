import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SystemInitLoader } from "@/components/navigation/SystemInitLoader";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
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
      className={`${inter.variable} ${inter.className} dark h-full antialiased`}
    >
      <body className={`${inter.className} min-h-full bg-background text-foreground`}>
        <AuthProvider>
          <TooltipProvider delay={300}>
            <SystemInitLoader>{children}</SystemInitLoader>
          </TooltipProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

