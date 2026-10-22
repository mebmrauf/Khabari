// Consistent page title block: small eyebrow, title, description and optional actions
export default function PageHeader({ eyebrow, title, description, actions }: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
      <div className="min-w-0">
        {eyebrow && <p className="section-subtitle">{eyebrow}</p>}
        <h1 className="section-title">{title}</h1>
        {description && <div className="text-gray-500 mt-1.5 max-w-2xl">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-3 flex-shrink-0">{actions}</div>}
    </div>
  );
}
