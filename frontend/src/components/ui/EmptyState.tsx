import type { LucideIcon } from "lucide-react";

// Friendly placeholder for empty lists: an icon, a short explanation and the next step
export default function EmptyState({ icon: Icon, title, description, action }: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="panel px-6 py-12 sm:py-16 text-center flex flex-col items-center">
      <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mb-4">
        <Icon className="w-7 h-7" aria-hidden />
      </div>
      <h2 className="text-lg font-bold text-stone-900">{title}</h2>
      {description && <p className="text-gray-500 mt-1.5 max-w-md">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
