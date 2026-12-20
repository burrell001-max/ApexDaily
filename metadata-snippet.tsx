// src/app/layout.tsx  (merge into your existing file)
import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL("https://apexdaily.com"), // change to your real domain
  title: "ApexDaily: free social media automation, AI videos and blog automation",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    siteName: "ApexDaily",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "ApexDaily" }],
  },
  twitter: { card: "summary_large_image", images: ["/opengraph-image.png"] },
};

// Organization JSON-LD (render once in the root layout <head> or body)
export const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "ApexDaily",
  url: "https://apexdaily.com",
  logo: "https://apexdaily.com/brand/logo-512.webp",
};

// Where to use the component:
//  Navbar : <Logo size="md" priority />
//  Footer : <Logo size="md" />
//  Auth   : <Logo size="lg" />
//  404 / loading : <Logo size="xl" showText={false} href={null} />
