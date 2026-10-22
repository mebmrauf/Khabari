import { ShieldCheck, Wallet, CreditCard, RotateCcw } from "lucide-react";

const POLICIES = [
  { icon: ShieldCheck, title: "Verified local shops", desc: "Every partner shop is checked before it can take orders, and rated by customers after each delivery." },
  { icon: Wallet, title: "Real shop prices", desc: "You see each shop's own price before ordering, so you can pick the best value near you." },
  { icon: CreditCard, title: "Cash or online", desc: "Pay the rider in cash, or pay online with bKash, Nagad or card through SSLCommerz." },
  { icon: RotateCcw, title: "Fair refunds", desc: "If a shop can't supply an item or cancels, you don't pay for it. Online payments are refunded." },
];

export default function OurPolicy() {
  return (
    <section className="panel p-5 sm:p-8">
      <h2 className="sr-only">Why Khabari</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {POLICIES.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="flex gap-4">
            <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
              <Icon className="w-6 h-6" aria-hidden />
            </span>
            <div>
              <h3 className="font-bold text-stone-900">{title}</h3>
              <p className="text-sm text-gray-500 mt-1">{desc}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
