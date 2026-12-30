import type { RangeId } from "@/lib/dashboard";

/**
 * The saved view: which account and which dates the user is looking at. It is
 * shared by every page that shows figures and remembered in a cookie, so the
 * server can render the right view on the first paint of the next visit.
 */
export type SavedView = {
  /** An account id, or "all" for every account together. */
  account: string;
  /** Null until the user picks a range; each page then uses its own default. */
  range: RangeId | null;
  from: string;
  to: string;
};

export const ALL_ACCOUNTS = "all";
export const VIEW_COOKIE = "spendly-view";
export const DEFAULT_VIEW: SavedView = {
  account: ALL_ACCOUNTS,
  range: null,
  from: "",
  to: "",
};

const RANGE_IDS: readonly string[] = [
  "this-month",
  "last-month",
  "last-3-months",
  "this-year",
  "all-time",
  "custom",
];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Reads the cookie value, falling back to defaults for anything malformed. */
export function parseSavedView(raw: string | undefined): SavedView {
  if (!raw) return DEFAULT_VIEW;
  try {
    const json = raw.startsWith("%") ? decodeURIComponent(raw) : raw;
    const data = JSON.parse(json) as Record<string, unknown> | null;
    if (!data || typeof data !== "object") return DEFAULT_VIEW;

    const range = text(data.range);
    const from = text(data.from);
    const to = text(data.to);
    return {
      account: text(data.account) || ALL_ACCOUNTS,
      range: RANGE_IDS.includes(range) ? (range as RangeId) : null,
      from: ISO_DATE.test(from) ? from : "",
      to: ISO_DATE.test(to) ? to : "",
    };
  } catch {
    return DEFAULT_VIEW;
  }
}

export function storeSavedView(view: SavedView): void {
  const value = encodeURIComponent(JSON.stringify(view));
  document.cookie = `${VIEW_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
}
