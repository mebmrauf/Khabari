"use client";
import Hero from "../components/Hero";
import HowItWorks from "../components/HowItWorks";
import Categories from "../components/Categories";
import BestSeller from "../components/BestSeller";
import OurPolicy from "../components/OurPolicy";

export default function Home() {
  return (
    <div className="pb-12">
      <Hero />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 mt-10 sm:mt-14">
        <HowItWorks />
        <Categories />
        <BestSeller />
        <OurPolicy />
      </div>
    </div>
  );
}
