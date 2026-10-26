import type { Metadata } from "next";
import { PROFILE } from "@/content/profile";
import "./globals.css";

export const metadata: Metadata = {
  title: `${PROFILE.name} - Homegirl HQ`,
  description: `A small 3D birthday experience for ${PROFILE.name}, with three connected rooms.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      {/* Google Fonts embed for Montenegrin Gothic One (preconnect + stylesheet). */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      {/* Shared root layout, so the font persists across routes; the rule only
          targets pages-router page-level links. Precedence is what makes React
          hoist the stylesheet into <head> instead of leaving it under <html>. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Montenegrin+Gothic+One&display=swap"
        precedence="default"
      />
      <body className="h-full bg-[#10101a] text-[#f6ebdd]">{children}</body>
    </html>
  );
}
