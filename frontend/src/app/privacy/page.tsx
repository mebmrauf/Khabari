import { cookies } from "next/headers";
import { siteCopy } from "../../../../shared/site.mjs";
import type { Metadata } from "next";
import LegalPage from "../../components/LegalPage";

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await cookies()).get('khabari_lang')?.value === 'bn' ? 'bn' : 'en';
  return { title: siteCopy[lang].privacy };
}

export default function Privacy() {
  return <LegalPage kind="privacy" />;
}
