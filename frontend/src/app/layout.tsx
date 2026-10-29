import { cookies } from "next/headers";
import { siteCopy } from "../../../shared/site.mjs";
import type { Metadata, Viewport } from "next";
import { Inter, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import Providers from "../components/Providers";
import Navbar from "../components/Navbar";
import Footer from "../components/footer";
import VerifyEmailBanner from "../components/VerifyEmailBanner";
import BottomNav from "../components/BottomNav";

// Inter for Latin text, Hind Siliguri for Bangla; served from the app, no render-blocking CSS import
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bangla = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-bangla", display: "swap" });

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await cookies()).get('khabari_lang')?.value === 'bn' ? 'bn' : 'en';
  const copy = siteCopy[lang];
  return { title: copy.title, description: copy.description, appleWebApp: { capable: true, title: copy.name, statusBarStyle: 'default' } };
}

export const viewport: Viewport = {
  themeColor: "#c2410c",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const lang = (await cookies()).get("khabari_lang")?.value === "bn" ? "bn" : "en";
  return (
    <html lang={lang} className={`${inter.variable} ${bangla.variable}`}>
      <body className="antialiased min-h-screen flex flex-col has-bottom-nav">
        <Providers initialLang={lang}>
          <Navbar />
          <VerifyEmailBanner />
          <main className="flex-1">
            {children}
          </main>
          <Footer />
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
