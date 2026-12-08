"use client";

import { useActionState, useState } from "react";
import {
  CheckCircle2,
  LoaderCircle,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  adjustSavingsGoalAction,
  deleteSavingsGoalAction,
  updateSavingsGoalAction,
} from "@/lib/actions/savings";
import type { Currency, SavingsGoalRow } from "@/db/types";
import { emptyFormState, type FormState } from "@/lib/form-types";
import { formatMinorForInput, formatMoney } from "@/lib/money";
import { GOAL_PRESET_COLORS } from "@/components/savings/create-goal-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function GoalCard({
  goal,
  currency,
}: {
  goal: SavingsGoalRow;
  currency: Currency;
}) {
  const [adjustMode, setAdjustMode] = useState<"deposit" | "withdraw" | null>(
    null,
  );
  const [adjustAmount, setAdjustAmount] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(goal.name);
  const [editTarget, setEditTarget] = useState(() =>
    formatMinorForInput(goal.target_amount_minor),
  );
  const [editColor, setEditColor] = useState(
    goal.color ?? GOAL_PRESET_COLORS[0],
  );

  const [adjustState, adjustAction, adjusting] = useActionState(
    adjustSavingsGoalAction,
    emptyFormState as FormState,
  );
  const [editState, editAction, editing] = useActionState(
    updateSavingsGoalAction,
    emptyFormState as FormState,
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteSavingsGoalAction,
    emptyFormState as FormState,
  );

  const [adjustClearedAt, setAdjustClearedAt] = useState(0);
  if (adjustState.savedAt && adjustState.savedAt !== adjustClearedAt) {
    setAdjustClearedAt(adjustState.savedAt);
    setAdjustAmount("");
    setAdjustMode(null);
  }

  const [editClearedAt, setEditClearedAt] = useState(0);
  if (editState.savedAt && editState.savedAt !== editClearedAt) {
    setEditClearedAt(editState.savedAt);
    setIsEditing(false);
  }

  const rawPercent =
    goal.target_amount_minor > 0
      ? (goal.current_amount_minor / goal.target_amount_minor) * 100
      : 0;
  const clampedPercent = Math.min(100, Math.max(0, rawPercent));
  const displayPercent = Math.round(rawPercent);
  const isComplete = goal.current_amount_minor >= goal.target_amount_minor;
  const remainingMinor = Math.max(
    0,
    goal.target_amount_minor - goal.current_amount_minor,
  );
  const accentColor = goal.color ?? GOAL_PRESET_COLORS[0];

  function openAdjust(mode: "deposit" | "withdraw") {
    setAdjustMode((current) => (current === mode ? null : mode));
    setAdjustAmount("");
    setIsEditing(false);
  }

  function openEdit() {
    setEditName(goal.name);
    setEditTarget(formatMinorForInput(goal.target_amount_minor));
    setEditColor(goal.color ?? GOAL_PRESET_COLORS[0]);
    setIsEditing((current) => !current);
    setAdjustMode(null);
  }

  return (
    <Card className="overflow-hidden">
      <div
        className="h-1 w-full"
        style={{ backgroundColor: accentColor }}
        aria-hidden="true"
      />
      <CardHeader className="flex-row items-start justify-between gap-3 pb-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: accentColor }}
              aria-hidden="true"
            />
            <CardTitle className="truncate">{goal.name}</CardTitle>
            {isComplete ? (
              <Badge variant="income">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                Reached
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {isComplete
              ? `Surplus of ${formatMoney(
                  goal.current_amount_minor - goal.target_amount_minor,
                  currency,
                )}`
              : `${formatMoney(remainingMinor, currency)} remaining`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Badge variant={isComplete ? "income" : "accent"} className="tabular-nums">
            {displayPercent}%
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={openEdit}
            aria-label={`Edit ${goal.name}`}
            aria-expanded={isEditing}
            title="Edit goal"
          >
            <Pencil aria-hidden="true" />
          </Button>
          <form
            action={deleteAction}
            onSubmit={(event) => {
              const confirmed = window.confirm(
                `Delete goal "${goal.name}"? This cannot be undone.`,
              );
              if (!confirmed) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={goal.id} />
            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              disabled={deleting}
              aria-label={`Delete ${goal.name}`}
              title="Delete goal"
              className="text-muted-foreground hover:text-destructive"
            >
              {deleting ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
            </Button>
          </form>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {deleteState.formError ? (
          <p className="text-xs text-destructive" role="alert">
            {deleteState.formError}
          </p>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
            <span className="font-semibold text-foreground">
              {formatMoney(goal.current_amount_minor, currency)}
            </span>
            <span className="text-xs text-muted-foreground">
              of {formatMoney(goal.target_amount_minor, currency)}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={`${goal.name} progress`}
            aria-valuenow={Math.min(100, Math.round(rawPercent))}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${clampedPercent}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={adjustMode === "deposit" ? "primary" : "outline"}
            size="sm"
            onClick={() => openAdjust("deposit")}
            aria-expanded={adjustMode === "deposit"}
          >
            <Plus aria-hidden="true" />
            Deposit
          </Button>
          <Button
            type="button"
            variant={adjustMode === "withdraw" ? "primary" : "outline"}
            size="sm"
            onClick={() => openAdjust("withdraw")}
            aria-expanded={adjustMode === "withdraw"}
            disabled={goal.current_amount_minor === 0 && adjustMode !== "withdraw"}
          >
            <Minus aria-hidden="true" />
            Withdraw
          </Button>
        </div>

        {adjustMode ? (
          <form
            action={adjustAction}
            className="space-y-3 rounded-lg border border-border bg-muted/40 p-3"
          >
            <input type="hidden" name="id" value={goal.id} />
            <input type="hidden" name="mode" value={adjustMode} />

            <div className="space-y-1.5">
              <Label htmlFor={`adjust-${goal.id}`}>
                {adjustMode === "deposit"
                  ? "Deposit amount"
                  : "Withdraw amount"}
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Input
                    id={`adjust-${goal.id}`}
                    name="amount"
                    inputMode="decimal"
                    placeholder="0.000"
                    autoComplete="off"
                    className="pr-16 tabular-nums"
                    value={adjustAmount}
                    aria-invalid={Boolean(adjustState.errors?.amount)}
                    onChange={(event) => setAdjustAmount(event.target.value)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                    {currency}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="submit" size="default" disabled={adjusting}>
                    {adjusting ? (
                      <LoaderCircle className="animate-spin" aria-hidden="true" />
                    ) : null}
                    {adjustMode === "deposit" ? "Add" : "Withdraw"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="default"
                    onClick={() => setAdjustMode(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
              <FieldError message={adjustState.errors?.amount} />
              {adjustState.formError ? (
                <p className="text-xs text-destructive" role="alert">
                  {adjustState.formError}
                </p>
              ) : null}
            </div>
          </form>
        ) : null}

        {isEditing ? (
          <form
            action={editAction}
            className="space-y-3 rounded-lg border border-border bg-muted/40 p-3"
          >
            <input type="hidden" name="id" value={goal.id} />
            <input type="hidden" name="color" value={editColor} />

            {editState.formError ? (
              <p className="text-xs text-destructive" role="alert">
                {editState.formError}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`edit-name-${goal.id}`}>Goal name</Label>
                <Input
                  id={`edit-name-${goal.id}`}
                  name="name"
                  maxLength={60}
                  value={editName}
                  aria-invalid={Boolean(editState.errors?.name)}
                  onChange={(event) => setEditName(event.target.value)}
                />
                <FieldError message={editState.errors?.name} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`edit-target-${goal.id}`}>Target amount</Label>
                <div className="relative">
                  <Input
                    id={`edit-target-${goal.id}`}
                    name="target_amount"
                    inputMode="decimal"
                    className="pr-16 tabular-nums"
                    value={editTarget}
                    aria-invalid={Boolean(editState.errors?.target_amount)}
                    onChange={(event) => setEditTarget(event.target.value)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                    {currency}
                  </span>
                </div>
                <FieldError message={editState.errors?.target_amount} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {GOAL_PRESET_COLORS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-label={`Use color ${preset}`}
                    aria-pressed={
                      editColor.toLowerCase() === preset.toLowerCase()
                    }
                    onClick={() => setEditColor(preset)}
                    className={cn(
                      "size-5 rounded-full ring-1 ring-inset ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      editColor.toLowerCase() === preset.toLowerCase() &&
                        "ring-2 ring-ring ring-offset-2 ring-offset-background",
                    )}
                    style={{ backgroundColor: preset }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={editing}>
                  {editing ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : null}
                  Save
                </Button>
              </div>
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
