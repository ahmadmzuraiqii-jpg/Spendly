"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { createSavingsGoalAction } from "@/lib/actions/savings";
import type { Currency } from "@/db/types";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const GOAL_PRESET_COLORS = [
  "#2A9D8F",
  "#3F9D6B",
  "#4C7DF0",
  "#5C6BC0",
  "#A06CD5",
  "#E39B2E",
  "#E07A5F",
  "#D65A8C",
];

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function CreateGoalForm({ currency }: { currency: Currency }) {
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("");
  const [color, setColor] = useState<string>(GOAL_PRESET_COLORS[0]);

  const [state, formAction, pending] = useActionState(
    createSavingsGoalAction,
    emptyFormState as FormState,
  );

  const [clearedAt, setClearedAt] = useState(0);
  if (state.savedAt && state.savedAt !== clearedAt) {
    setClearedAt(state.savedAt);
    setName("");
    setTargetAmount("");
    setCurrentAmount("");
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="color" value={color} />

      {state.formError ? <Alert variant="error">{state.formError}</Alert> : null}
      {state.success ? <Alert variant="success">{state.success}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="goal-name">Goal name</Label>
          <Input
            id="goal-name"
            name="name"
            placeholder="e.g. Emergency Fund"
            maxLength={60}
            autoComplete="off"
            value={name}
            aria-invalid={Boolean(state.errors?.name)}
            onChange={(event) => setName(event.target.value)}
          />
          <FieldError message={state.errors?.name} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="goal-target">Target amount</Label>
          <div className="relative">
            <Input
              id="goal-target"
              name="target_amount"
              inputMode="decimal"
              placeholder="0.000"
              autoComplete="off"
              className="pr-16 tabular-nums"
              value={targetAmount}
              aria-invalid={Boolean(state.errors?.target_amount)}
              onChange={(event) => setTargetAmount(event.target.value)}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
              {currency}
            </span>
          </div>
          <FieldError message={state.errors?.target_amount} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="goal-initial">
            Starting saved
            <span className="font-normal text-muted-foreground"> (optional)</span>
          </Label>
          <div className="relative">
            <Input
              id="goal-initial"
              name="current_amount"
              inputMode="decimal"
              placeholder="0.000"
              autoComplete="off"
              className="pr-16 tabular-nums"
              value={currentAmount}
              aria-invalid={Boolean(state.errors?.current_amount)}
              onChange={(event) => setCurrentAmount(event.target.value)}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
              {currency}
            </span>
          </div>
          <FieldError message={state.errors?.current_amount} />
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Accent color
          </span>
          <div className="flex flex-wrap gap-1.5">
            {GOAL_PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-label={`Use color ${preset}`}
                aria-pressed={color.toLowerCase() === preset.toLowerCase()}
                onClick={() => setColor(preset)}
                className={cn(
                  "size-6 rounded-full ring-1 ring-inset ring-black/10 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring",
                  color.toLowerCase() === preset.toLowerCase() &&
                    "ring-2 ring-ring ring-offset-2 ring-offset-background",
                )}
                style={{ backgroundColor: preset }}
              />
            ))}
          </div>
          <FieldError message={state.errors?.color} />
        </div>

        <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:min-w-36">
          {pending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : null}
          {pending ? "Creating…" : "Create goal"}
        </Button>
      </div>
    </form>
  );
}
