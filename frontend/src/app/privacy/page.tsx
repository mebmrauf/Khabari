import type { Metadata } from "next";
import LegalPage from "../../components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy — Khabari" };

export default function Privacy() {
  return <LegalPage kind="privacy" />;
}
