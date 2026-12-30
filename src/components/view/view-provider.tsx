"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AccountRow } from "@/db/types";
import { resolveRange, type DateWindow, type RangeId } from "@/lib/dashboard";
import { ALL_ACCOUNTS, storeSavedView, type SavedView } from "@/lib/view";

type ViewContextValue = {
  view: SavedView;
  updateView: (changes: Partial<SavedView>) => void;
  monthStartDay: number;
};

const ViewContext = createContext<ViewContextValue | null>(null);

/**
 * Lives in the app layout, which stays mounted while moving between pages, so
 * the chosen account and dates carry over everywhere.
 */
export function ViewProvider({
  initialView,
  monthStartDay,
  children,
}: {
  initialView: SavedView;
  monthStartDay: number;
  children: ReactNode;
}) {
  const [view, setView] = useState(initialView);

  const value = useMemo(
    () => ({
      view,
      monthStartDay,
      updateView: (changes: Partial<SavedView>) => {
        const next = { ...view, ...changes };
        setView(next);
        storeSavedView(next);
      },
    }),
    [view, monthStartDay],
  );

  return <ViewContext.Provider value={value}>{children}</ViewContext.Provider>;
}

export type ActiveView = {
  /** A real account id, or "all". */
  accountId: string;
  rangeId: RangeId;
  window: DateWindow;
  monthStartDay: number;
  selectAccount: (id: string) => void;
  selectRange: (id: RangeId) => void;
  setDates: (from: string, to: string) => void;
  customFrom: string;
  customTo: string;
};

export function useActiveView(
  accounts: readonly AccountRow[],
  today: string,
  defaultRange: RangeId = "this-month",
): ActiveView {
  const context = useContext(ViewContext);
  if (!context) {
    throw new Error("useActiveView must be used inside ViewProvider");
  }
  const { view, updateView, monthStartDay } = context;

  // The saved account may have been removed, or belong to another login.
  const accountId = accounts.some((account) => account.id === view.account)
    ? view.account
    : ALL_ACCOUNTS;
  const rangeId = view.range ?? defaultRange;
  const window = useMemo(
    () =>
      resolveRange(
        rangeId,
        { from: view.from, to: view.to },
        today,
        monthStartDay,
      ),
    [rangeId, view.from, view.to, today, monthStartDay],
  );

  return {
    accountId,
    rangeId,
    window,
    monthStartDay,
    selectAccount: (id) => updateView({ account: id }),
    selectRange: (id) => {
      if (id !== "custom") {
        updateView({ range: id });
        return;
      }
      // Start from the dates already on screen, so they only need adjusting.
      const base =
        rangeId === "all-time"
          ? resolveRange("this-month", { from: "", to: "" }, today, monthStartDay)
          : window;
      updateView({ range: "custom", from: base.start, to: base.end });
    },
    setDates: (from, to) => updateView({ range: "custom", from, to }),
    customFrom: view.from,
    customTo: view.to,
  };
}

/** Keeps the rows that belong to the chosen account. */
export function inAccount<T extends { account_id: string }>(
  rows: readonly T[],
  accountId: string,
): readonly T[] {
  return accountId === ALL_ACCOUNTS
    ? rows
    : rows.filter((row) => row.account_id === accountId);
}
