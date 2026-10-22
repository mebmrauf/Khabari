"use client";
import Link from "next/link";
import { CalendarDays, Store, ShieldCheck, Banknote, Clock } from "lucide-react";

const POINTS = [
  { icon: ShieldCheck, text: "Verified local shops" },
  { icon: Banknote, text: "Cash or online payment" },
  { icon: Clock, text: "Live delivery tracking" },
];

export default function Hero() {
  return (
    <section className="bg-gradient-to-b from-orange-50 to-[var(--canvas)] border-b border-stone-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
        <div className="animate-fade-in">
          <p className="section-subtitle">Ajke ki ranna hobe?</p>
          <h1 className="text-[2rem] leading-[1.15] sm:text-5xl lg:text-[3.4rem] font-extrabold text-stone-900 tracking-tight">
            Plan your meals. Get your <span className="text-orange-600">bazar</span> from the shop next door.
          </h1>
          <p className="text-gray-500 text-base sm:text-lg mt-5 max-w-xl">
            Khabari turns your family&apos;s meal plan into a priced bazar list, compares the neighbourhood shops that deliver to you, and brings it to your door.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-7">
            <Link href="/planner" className="btn-primary btn-lg">
              <CalendarDays className="w-5 h-5" aria-hidden /> Plan my week
            </Link>
            <Link href="/shops" className="btn-secondary btn-lg">
              <Store className="w-5 h-5" aria-hidden /> Shops near me
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2 text-sm font-medium text-stone-700">
                <Icon className="w-5 h-5 text-orange-600 flex-shrink-0" aria-hidden /> {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative animate-fade-in hidden sm:block" style={{ animationDelay: "0.1s" }}>
          <div className="rounded-3xl overflow-hidden shadow-xl aspect-[4/3] bg-stone-100">
            <img
              src="https://images.unsplash.com/photo-1596797038530-2c107229654b?w=900&q=80"
              alt="Fresh vegetables and spices at a Bangladeshi market"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
