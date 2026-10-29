"use client";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import ContactForm from "../../components/ContactForm";
import PageHeader from "../../components/ui/PageHeader";
import { supportPhone } from "../../../../shared/site.mjs";
import { useT, type TranslationKey } from "../../i18n";

const DETAILS: { icon: typeof MapPin; title: TranslationKey; lines: (TranslationKey | string)[]; href?: string }[] = [
  { icon: MapPin, title: "contactPage.office", lines: ["contactPage.officeLine1", "contactPage.officeLine2"] },
  { icon: Phone, title: "contactPage.phone", lines: [supportPhone.display], href: `tel:${supportPhone.tel}` },
  { icon: Mail, title: "contactPage.email", lines: ["bmrauf.me@gmail.com"], href: "mailto:bmrauf.me@gmail.com" },
  { icon: Clock, title: "contactPage.hours", lines: ["contactPage.hours1", "contactPage.hours2"] },
];

export default function Contact() {
  const t = useT();
  // Lines are translation keys, except the phone number and email address
  const line = (value: string) => value.startsWith("contactPage.") ? t(value as TranslationKey) : value;
  return (
    <div className="page page-medium">
      <PageHeader eyebrow={t("contactPage.eyebrow")} title={t("contactPage.title")} description={t("contactPage.intro")} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <ul className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 content-start">
          {DETAILS.map(({ icon: Icon, title, lines, href }) => (
            <li key={title} className="panel p-4 flex gap-4">
              <span className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0"><Icon className="w-5 h-5" aria-hidden /></span>
              <div>
                <p className="font-semibold text-stone-900">{t(title)}</p>
                {href
                  ? <a href={href} className="text-orange-700 hover:underline">{lines[0]}</a>
                  : lines.map(l => <p key={l} className="text-gray-500">{line(l)}</p>)}
              </div>
            </li>
          ))}
        </ul>

        <div className="lg:col-span-3 panel p-5 sm:p-7">
          <h2 className="text-lg font-bold text-stone-900 mb-4">{t("contactPage.send")}</h2>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
