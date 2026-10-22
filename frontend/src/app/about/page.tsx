import Link from "next/link";
import { Store, CalendarDays, Wallet, Handshake } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";

const VALUES = [
  { icon: Store, title: "Local shops first", desc: "Your neighbourhood mudi dokan knows you. We help them reach more families instead of replacing them." },
  { icon: CalendarDays, title: "Plan, then shop", desc: "Deciding what to cook comes first. Your bazar list follows from your meal plan, so less is wasted." },
  { icon: Wallet, title: "Fair, clear prices", desc: "You see each shop's own price before you order, and only pay for what is delivered." },
  { icon: Handshake, title: "Trust both ways", desc: "Shops are verified before they go live, and customers rate every delivery." },
];

export default function About() {
  return (
    <div className="page page-medium">
      <PageHeader
        eyebrow="About us"
        title="Making daily bazar easier for every family"
        description="Khabari is a Dhaka-made platform that connects households with the trusted grocery shops around them."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 items-center mb-10">
        <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-stone-100">
          <img src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=900&q=80" alt="Fresh vegetables at a local market" className="w-full h-full object-cover" />
        </div>
        <div className="space-y-4 text-stone-700">
          <h2 className="text-xl font-bold text-stone-900">Why we built Khabari</h2>
          <p>Every day, millions of families ask the same question: what should we cook today, and what do we need to buy? Prices keep rising, and the trips to the bazar add up.</p>
          <p>Khabari helps you plan the week&apos;s meals around your budget, turns them into one bazar list, and shows which nearby shops have everything and at what price. The shop delivers, and you pay in cash or online.</p>
          <p>For shopkeepers, Khabari is a simple way to take orders from their phone, manage prices and keep their baki khata digital.</p>
          <Link href="/partner" className="btn-secondary">Partner with us</Link>
        </div>
      </div>

      <h2 className="text-xl font-bold text-stone-900 mb-4">What we care about</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {VALUES.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="panel p-5 flex gap-4">
            <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0"><Icon className="w-6 h-6" aria-hidden /></span>
            <div>
              <h3 className="font-bold text-stone-900">{title}</h3>
              <p className="text-gray-500 mt-1">{desc}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
