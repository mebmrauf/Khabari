import { cookies } from "next/headers";
import { siteCopy } from "../../../shared/site.mjs";
import type { Metadata } from "next";
import { Inter, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import Providers from "../components/Providers";
import AppWrapper from "../components/AppWrapper";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const bangla = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-bangla", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await cookies()).get('khabari_lang')?.value === 'bn' ? 'bn' : 'en';
  const copy = siteCopy[lang];
  return { title: copy.adminTitle, description: copy.adminDescription, appleWebApp: { capable: true, title: copy.name, statusBarStyle: 'default' } };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const lang = (await cookies()).get("khabari_lang")?.value === "bn" ? "bn" : "en";
  return (
    <html lang={lang} className={`${inter.variable} ${bangla.variable}`}>
      <body>
        <Providers initialLang={lang}>
          <AppWrapper>{children}</AppWrapper>
        </Providers>
      </body>
    </html>
  );
}
