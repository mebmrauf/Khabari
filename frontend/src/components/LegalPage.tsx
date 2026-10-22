"use client";
import { useT, type TranslationKey } from "../i18n";

const SECTION_COUNT = { terms: 8, privacy: 7 } as const;

// Terms and privacy text in the reader's language
export default function LegalPage({ kind }: { kind: keyof typeof SECTION_COUNT }) {
  const t = useT();
  const sections = Array.from({ length: SECTION_COUNT[kind] }, (_, i) => i + 1);
  return (
    <div className="page page-narrow">
      <h1 className="section-title mb-2">{t(`${kind}.title`)}</h1>
      <p className="text-gray-500 mb-8">{t(`${kind}.intro`)}</p>
      <div className="panel p-5 sm:p-8 space-y-7">
        {sections.map(n => (
          <section key={n}>
            <h2 className="text-lg font-bold text-stone-900 mb-1.5">{t(`${kind}.${n}.title` as TranslationKey)}</h2>
            <p className="text-stone-700">{t(`${kind}.${n}.text` as TranslationKey)}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
