import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { assessmentComponents, maximumLabel } from "@/lib/exam-assessment";
import {
  display,
  percentage,
  validate,
  combinedMaximum,
  combinedSettings,
  type Settings,
  type Field,
} from "@/lib/exam-configuration";

export function CombinePrompt({
  value,
  onChoose,
  onCancel,
}: {
  value: Settings;
  onChoose: (next: Settings) => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Combine examination marks?</AlertDialogTitle>
          <AlertDialogDescription>
            Combine theory ({display(value.theoryMaxMarks)}) and practical (
            {display(value.practicalMaxMarks)}) into one exam maximum of{" "}
            {display(combinedMaximum(value))}, or keep only the theory maximum. Monthly assessment
            stays unchanged.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-wrap gap-2">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-secondary text-secondary-foreground hover:bg-secondary/80"
            onClick={() => onChoose(combinedSettings(value, false))}
          >
            Keep theory only
          </AlertDialogAction>
          <AlertDialogAction onClick={() => onChoose(combinedSettings(value, true))}>
            Combine marks
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
const colors = ["bg-emerald-600", "bg-blue-500", "bg-amber-500"];
export function AssessmentFields({
  core,
  value: v,
  onChange,
  readonly = false,
}: {
  core: boolean;
  value: Settings;
  onChange?: (c: Settings) => void;
  readonly?: boolean;
}) {
  const { errors, total } = validate(v);
  const uid = useId();
  const [prompt, ask] = useState(false);
  function input(key: Field, title: string, color?: string) {
    return (
      <label key={key} className="min-w-0 space-y-1 text-xs font-medium">
        <span className="flex items-center gap-1">
          {color && <span className={"size-2 rounded-full " + color} />}
          {title}
        </span>
        <Input
          aria-label={title}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? uid + key : undefined}
          inputMode="decimal"
          readOnly={readonly}
          value={v[key] ?? ""}
          onChange={(e) => onChange?.({ ...v, [key]: e.target.value })}
        />
        {errors[key] && (
          <span id={uid + key} className="block text-destructive">
            {errors[key]}
          </span>
        )}
      </label>
    );
  }
  return (
    <div className="space-y-3">
      {prompt && (
        <CombinePrompt
          value={v}
          onCancel={() => ask(false)}
          onChoose={(next) => {
            ask(false);
            onChange?.(next);
          }}
        />
      )}
      <div className="flex flex-wrap gap-4 text-sm">
        {core && (
          <label className="flex items-center gap-2">
            <Switch
              disabled={readonly}
              checked={!!v.hasPractical}
              onCheckedChange={(checked) => {
                if (checked)
                  onChange?.({
                    ...v,
                    hasTheory: true,
                    hasPractical: true,
                    practicalMaxMarks: Number(v.practicalMaxMarks) > 0 ? v.practicalMaxMarks : "",
                  });
                else if (combinedMaximum(v) !== undefined) ask(true);
                else onChange?.(combinedSettings(v, false));
              }}
            />
            Separate Practical Marks
          </label>
        )}
        <label className="flex items-center gap-2">
          <Switch
            disabled={readonly}
            checked={!!v.hasMonthlyAssessment}
            onCheckedChange={(checked) => onChange?.({ ...v, hasMonthlyAssessment: checked })}
          />
          Include Monthly Assessment
        </label>
        <label className="flex items-center gap-2">
          <Switch
            disabled={readonly}
            checked={!!v.isActive}
            onCheckedChange={(checked) => onChange?.({ ...v, isActive: checked })}
          />
          Active
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {assessmentComponents.map(
          ([flag, key], i) => v[flag] && input(key, maximumLabel(key, v.hasPractical), colors[i]),
        )}
        {input("passMark", "Pass Mark")}
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {assessmentComponents.map(
          ([flag, key], i) =>
            v[flag] &&
            total > 0 &&
            !errors[key] && (
              <span
                key={key}
                className={colors[i]}
                style={{ width: (Number(v[key]) * 100) / total + "%" }}
              />
            ),
        )}
      </div>
      <div
        className="flex flex-wrap justify-between gap-2 text-sm font-semibold tabular-nums"
        aria-live="polite"
      >
        <span>Total maximum · {display(total)}</span>
        <span>Pass percentage · {percentage(v, total)}</span>
      </div>
      {errors.total && <p className="text-sm text-destructive">{errors.total}</p>}
    </div>
  );
}
