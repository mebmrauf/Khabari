import type { Metadata } from "next";
import LegalPage from "../../components/LegalPage";

export const metadata: Metadata = { title: "Terms of Service — Khabari" };

export default function Terms() {
  return <LegalPage kind="terms" />;
}
