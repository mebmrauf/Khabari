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

export const metadata: Metadata = {
  title: "Khabari — Plan meals, order bazar from shops near you",
  description: "Plan your family's meals on a budget, turn them into a bazar list, and order from trusted neighbourhood shops near you.",
  keywords: ["grocery", "bazar list", "meal planner", "Dhaka", "Khabari"],
  appleWebApp: { capable: true, title: "Khabari", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#ea580c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${bangla.variable}`}>
      <body className="antialiased min-h-screen flex flex-col has-bottom-nav">
        <Providers>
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
