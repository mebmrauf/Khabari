import Link from "next/link";
import { CalendarDays, ClipboardList, Store, Bike, ArrowRight } from "lucide-react";
import SectionHeader from "./ui/SectionHeader";

const STEPS = [
  { icon: CalendarDays, title: "Plan your meals", text: "Pick recipes for the week, or let AI plan around your budget and your family's tastes." },
  { icon: ClipboardList, title: "Get your bazar list", text: "Ingredients are added up for you. Tick off what's already in the kitchen." },
  { icon: Store, title: "Compare nearby shops", text: "See which neighbourhood shops have everything and what it costs at each." },
  { icon: Bike, title: "Delivered to your door", text: "Pay cash or online, and follow the rider live on the map." },
];

export default function HowItWorks() {
  return (
    <section>
      <SectionHeader eyebrow="How it works" title="From meal plan to doorstep in four steps" />
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                <Icon className="w-6 h-6" aria-hidden />
              </span>
              <span className="text-sm font-bold text-gray-400">Step {i + 1}</span>
            </div>
            <h3 className="font-bold text-stone-900">{title}</h3>
            <p className="text-sm text-gray-500 mt-1">{text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-stone-800"><span className="font-semibold">Own a grocery shop?</span> Get orders from families nearby. Free to join.</p>
        <Link href="/partner" className="btn-outline btn-sm self-start sm:self-auto whitespace-nowrap">
          Become a partner <ArrowRight className="w-4 h-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
