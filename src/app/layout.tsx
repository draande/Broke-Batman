import { DM_Sans, Oswald, JetBrains_Mono } from "next/font/google";
import { brand } from "@/lib/brand";
import type { Metadata } from "next";
import "@/app/globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-oswald",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.APP_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "http://localhost:3000"),
  ),
  title: {
    default: "Broke Batman | Job Application Tracker",
    template: "%s | Broke Batman",
  },
  description: brand.description,
  applicationName: brand.name,
  icons: { icon: "/brand/mark.svg", apple: "/brand/mark.svg" },
  openGraph: {
    type: "website",
    siteName: brand.name,
    title: brand.name,
    description: brand.description,
  },
  twitter: {
    card: "summary_large_image",
    title: brand.name,
    description: brand.description,
    images: ["/opengraph-image"],
  },
};

const themeInitScript = `try{var d=document.documentElement;var t=localStorage.getItem("bat_theme");if(t==="light"||t==="dark"||t==="noir"||t==="beyond")d.dataset.theme=t;if(localStorage.getItem("bat_stealth")==="1")d.dataset.stealth="on";if(localStorage.getItem("bat_detective")==="1")d.dataset.detective="on";if(localStorage.getItem("bat_cinematic")==="0")d.dataset.cinematic="off";}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${oswald.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
