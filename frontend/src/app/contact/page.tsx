import { MapPin, Phone, Mail, Clock } from "lucide-react";
import ContactForm from "../../components/ContactForm";
import PageHeader from "../../components/ui/PageHeader";

const DETAILS = [
  { icon: MapPin, title: "Office", lines: ["Kha 224 Pragati Sarani,", "Merul Badda, Dhaka 1212"] },
  { icon: Phone, title: "Phone", lines: ["+880 1726-339233"], href: "tel:+8801726339233" },
  { icon: Mail, title: "Email", lines: ["bmrauf.me@gmail.com"], href: "mailto:bmrauf.me@gmail.com" },
  { icon: Clock, title: "Support hours", lines: ["Sat–Thu: 9am – 9pm", "Fri: 2pm – 9pm"] },
];

export default function Contact() {
  return (
    <div className="page page-medium">
      <PageHeader eyebrow="Get in touch" title="Contact us" description="Questions about an order, a shop or your account? Send us a message and we'll reply as soon as we can." />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <ul className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 content-start">
          {DETAILS.map(({ icon: Icon, title, lines, href }) => (
            <li key={title} className="panel p-4 flex gap-4">
              <span className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0"><Icon className="w-5 h-5" aria-hidden /></span>
              <div>
                <p className="font-semibold text-stone-900">{title}</p>
                {href
                  ? <a href={href} className="text-orange-700 hover:underline">{lines[0]}</a>
                  : lines.map(line => <p key={line} className="text-gray-500">{line}</p>)}
              </div>
            </li>
          ))}
        </ul>

        <div className="lg:col-span-3 panel p-5 sm:p-7">
          <h2 className="text-lg font-bold text-stone-900 mb-4">Send a message</h2>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
