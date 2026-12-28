import { AlertCircle } from "lucide-react";
import { ApiError } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
export function ErrorAlert({
  error,
  title = "Request failed",
}: {
  error: unknown;
  title?: string;
}) {
  const message = error instanceof Error ? error.message : "Unable to complete the request";
  const details =
    error instanceof ApiError ? (error.details as { errors?: unknown } | undefined) : undefined;
  const errors = Array.isArray(details?.errors) ? details.errors : [];
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {message}
        {errors.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {errors.map((item: unknown, index) => {
              const entry =
                typeof item === "object" && item ? (item as Record<string, unknown>) : null;
              return (
                <li key={index}>
                  {entry
                    ? [
                        entry.row != null ? `Row ${entry.row}` : null,
                        entry.studentId != null ? `Student ${entry.studentId}` : null,
                        entry.field,
                        entry.message,
                      ]
                        .filter((value) => value != null)
                        .map(String)
                        .join(": ")
                    : String(item)}
                </li>
              );
            })}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  );
}
