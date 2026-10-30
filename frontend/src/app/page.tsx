"use client";
import Link from "next/link";
import { useContext, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, UsersRound } from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import { homeFor } from "../utils/next";
import Hero from "../components/Hero";
import SignedInHome from "../components/SignedInHome";
import HowItWorks from "../components/HowItWorks";
import Categories from "../components/Categories";
import BestSeller from "../components/BestSeller";
import WhyKhabari from "../components/WhyKhabari";
import PartnerBand from "../components/PartnerBand";
import { useT } from "../i18n";

// Short pointer to mess hisab for flatmates who share bazar
function MessPromo() {
  const t = useT();
  return (
    <section className="panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
      <span className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
        <UsersRound className="w-6 h-6" aria-hidden />
      </span>
      <div className="flex-1">
        <p className="section-subtitle !mb-1">{t("home.messEyebrow")}</p>
        <h2 className="text-lg sm:text-xl font-bold text-stone-900">{t("home.messTitle")}</h2>
        <p className="text-gray-500 mt-1">{t("home.messText")}</p>
      </div>
      <Link href="/mess" className="btn-secondary self-start sm:self-auto whitespace-nowrap">
        {t("home.messCta")} <ArrowRight className="w-4 h-4" aria-hidden />
      </Link>
    </section>
  );
}

export default function Home() {
  const { role, authLoading, token, user } = useContext(ShopContext)!;
  const router = useRouter();
  const home = homeFor(role);
  // Shopkeepers and riders start on their dashboard; the shop front stays one tap away under Shops
  useEffect(() => { if (!authLoading && home !== "/") router.replace(home); }, [authLoading, home, router]);

  // Signed-in customers get their orders and shortcuts; the pitch is for first-time visitors
  if (token && user && home === "/") {
    return (
      <div className="pb-12">
        <SignedInHome />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 mt-10 sm:mt-14">
          <Categories />
          <BestSeller />
        </div>
      </div>
    );
  }

  return (
    <div className="pb-12">
      <Hero />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 mt-10 sm:mt-14">
        <WhyKhabari />
        <HowItWorks />
        <Categories />
        <BestSeller />
        <MessPromo />
        <PartnerBand />
      </div>
    </div>
  );
}
