import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import LayoutManager from "@/components/layout/LayoutManager";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { connectDB } from "@/lib/db";
import { Category } from "@/models/category";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DEFAULT_DESCRIPTION =
  "Shop custom PCs, graphics cards, processors, gaming monitors, and high-performance PC hardware in India at PC Bazar. Genuine warranty and fast dispatch.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "PC Bazar — Custom PCs, GPUs & Hardware Store",
    template: "%s | PC Bazar",
  },
  description: DEFAULT_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "PC Bazar — Custom PCs, GPUs & Hardware Store",
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: "/logo.jpeg",
        width: 512,
        height: 512,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PC Bazar — Custom PCs, GPUs & Hardware Store",
    description: DEFAULT_DESCRIPTION,
    images: ["/logo.jpeg"],
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

async function getFooterCategories(): Promise<Array<{ name: string; slug: string }>> {
  try {
    await connectDB();
    const categories = await Category.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(4)
      .select("name slug")
      .lean<Array<{ name: string; slug: string }>>();
    return categories.map((c) => ({ name: c.name, slug: c.slug }));
  } catch {
    return [];
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const footerCategories = await getFooterCategories();

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon-192.png`,
  };

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/collection?search={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <LayoutManager footerCategories={footerCategories}>
            {children}
          </LayoutManager>
          <Toaster position="bottom-right" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
