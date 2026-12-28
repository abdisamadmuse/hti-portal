import { PageHeading } from "@/components/PageHeading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Construction, Plus, ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function PlaceholderPage({
  title,
  description,
  icon: Icon = Construction,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading title={title} description={description} icon={Icon} />
        <Button>
          <Plus className="mr-2 h-4 w-4" /> New {title.split(" ")[0]}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Records", value: "—" },
          { label: "Active", value: "—" },
          { label: "Inactive", value: "—" },
          { label: "This Month", value: "—" },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-2 text-2xl font-semibold text-foreground">{stat.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">Awaiting data source</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-primary" />
            {title}
          </CardTitle>
          <CardDescription>
            This module is under construction. Data tables and workflows for {title.toLowerCase()}{" "}
            will appear here soon.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border py-16 text-center">
            <div className="rounded-full bg-primary/10 p-4">
              <Icon className="h-8 w-8 text-primary" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium text-foreground">Module coming soon</p>
              <p className="max-w-md text-sm text-muted-foreground">
                We're preparing the full {title.toLowerCase()} experience. In the meantime, explore
                the dashboard for a live overview.
              </p>
            </div>
            <Button variant="outline">
              Learn more <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
