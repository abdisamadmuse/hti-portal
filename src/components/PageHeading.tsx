import type { ReactNode } from "react";
import { Layers3, type LucideIcon } from "lucide-react";

export function PageHeading({
  title,
  description,
  icon: Icon = Layers3,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div data-ui="page-heading" className="flex min-w-0 items-start gap-3.5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-700 shadow-sm">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="min-w-0 pt-0.5">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
        {description && (
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>
        )}
      </div>
    </div>
  );
}
