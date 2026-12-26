import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource/lilita-one/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Neko Hub: Fortnite shop, skins and locker",
  description: "See today's Fortnite item shop, look up any skin or item, and keep track of what you own and what you want.",
  icons: { icon: "/favicon.png", shortcut: "/favicon.png", apple: "/neko-fox.png" },
  openGraph: { title: "Neko Hub", description: "Know your collection. Shape your identity.", images: ["/og.png"] },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
