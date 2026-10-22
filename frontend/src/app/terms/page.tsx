import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Service — Khabari" };

const SECTIONS = [
  ["Using Khabari", "Khabari lets you buy groceries, plan meals, share recipes and take part in community bounties. By creating an account you agree to use the service lawfully and to keep your login details private."],
  ["Orders and payment", "Orders are paid in cash on delivery. Prices shown at checkout include a delivery fee and a service fee. Grocery-list prices come from partner stores and are confirmed when you place the order. You can cancel an order until a shopper starts working on it."],
  ["Recipes and content", "You keep ownership of recipes and photos you share, and give Khabari permission to show them in the app. Recipes are reviewed before they are published. Don't upload content you don't have the right to share."],
  ["Reward points", "Points are earned for approved recipes, larger orders and accepted bounty submissions. Points offered on a bounty are held until you accept a submission or cancel the bounty. Points have no cash value."],
  ["Stores and delivery partners", "Shopkeepers are responsible for the accuracy of their prices and stock. Stores are verified by Khabari before their items are offered to customers."],
  ["Changes", "We may update these terms as the service evolves. Continued use after an update means you accept the new terms."],
];

export default function Terms() {
  return (
    <div className="page page-narrow">
      <h1 className="section-title mb-2">Terms of Service</h1>
      <p className="text-gray-500 mb-8">Questions? Contact us through the Contact page.</p>
      <div className="panel p-5 sm:p-8 space-y-7">
        {SECTIONS.map(([title, body]) => (
          <section key={title}>
            <h2 className="text-lg font-bold text-stone-900 mb-1.5">{title}</h2>
            <p className="text-stone-700">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
