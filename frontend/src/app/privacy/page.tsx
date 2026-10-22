import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy — Khabari" };

const SECTIONS = [
  ["What we collect", "Your name, email address and a securely hashed password; the delivery addresses and phone numbers you enter at checkout; your orders, meal plans, recipes, likes and saved recipes; and your dietary preferences and budget if you set them."],
  ["How we use it", "To deliver your orders, show your order history, personalise AI meal plans, and send you notifications about your orders, recipes and bounties. Delivery partners see your name, phone and address only for orders they deliver. Stores see the items you ordered from them and your delivery address."],
  ["Live location", "Delivery partners can choose to share their live location while an order is out for delivery. It is sent only to the customer of that order and is not stored."],
  ["AI meal planning", "When you use the AI planner, your dietary preferences, budget, your current plan and your request are sent to our AI provider to generate a plan. Your name and contact details are not included."],
  ["Your choices", "You can update your profile and preferences at any time from your profile page. To delete your account and data, contact us through the Contact page."],
  ["Storage", "Your login and cart are kept in your browser's local storage on this device. Log out to remove your login from the device."],
];

export default function Privacy() {
  return (
    <div className="page page-narrow">
      <h1 className="section-title mb-2">Privacy Policy</h1>
      <p className="text-gray-500 mb-8">How Khabari handles your information.</p>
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
