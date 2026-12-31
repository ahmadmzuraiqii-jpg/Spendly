import type {
  CategoryType,
  DebtDirection,
  TransactionType,
} from "@/db/types";
import { CATEGORY_ICON_SLUGS } from "@/lib/category-icons";
import {
  parseAmountToMinor,
  parseNonNegativeAmountToMinor,
  parseSignedAmountToMinor,
} from "@/lib/money";

export type FieldErrors = Record<string, string>;

export type TransactionFormValue = {
  amountMinor: number;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  date: string;
  description: string | null;
  merchant: string | null;
};

export type CategoryFormValue = {
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
};

export type TemplateFormValue = {
  name: string;
  amountMinor: number;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  description: string | null;
  merchant: string | null;
};

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldErrors };

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** True for strings that are a real calendar date in YYYY-MM-DD form. */
export function isValidDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1900 || year > 2200 || month < 1 || month > 12) return false;

  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for non-empty UUID strings (e.g., Supabase primary/foreign keys). */
export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isTransactionType(value: string): value is TransactionType {
  return value === "income" || value === "expense";
}

export function parseTransactionForm(
  formData: FormData,
): ParseResult<TransactionFormValue> {
  const errors: FieldErrors = {};

  const amount = parseAmountToMinor(readString(formData, "amount"));
  if (!amount.ok) {
    errors.amount = amount.message;
  }

  const type = readString(formData, "type");
  if (!isTransactionType(type)) {
    errors.type = "Choose income or expense.";
  }

  const categoryId = readString(formData, "category_id").trim();
  if (!isValidUuid(categoryId)) {
    errors.category_id = "Choose a category.";
  }

  const accountId = readString(formData, "account_id").trim();
  if (!isValidUuid(accountId)) {
    errors.account_id = "Choose an account.";
  }

  const date = readString(formData, "date").trim();
  if (!isValidDateString(date)) {
    errors.date = "Choose a valid date.";
  }

  const descriptionRaw = readString(formData, "description").trim();
  let description: string | null = null;
  if (descriptionRaw.length > 0) {
    if (descriptionRaw.length > 200) {
      errors.description = "Keep the description under 200 characters.";
    } else {
      description = descriptionRaw;
    }
  }

  const merchantRaw = readString(formData, "merchant").trim();
  let merchant: string | null = null;
  if (merchantRaw.length > 0) {
    if (merchantRaw.length > 120) {
      errors.merchant = "Keep the merchant under 120 characters.";
    } else {
      merchant = merchantRaw;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      amountMinor: amount.ok ? amount.minor : 0,
      type: isTransactionType(type) ? type : "expense",
      categoryId,
      accountId,
      date,
      description,
      merchant,
    },
  };
}

export function parseCategoryForm(
  formData: FormData,
): ParseResult<CategoryFormValue> {
  const errors: FieldErrors = {};

  const name = readString(formData, "name").trim();
  if (name.length < 1) {
    errors.name = "Give the category a name.";
  } else if (name.length > 40) {
    errors.name = "Keep the name under 40 characters.";
  }

  const type = readString(formData, "type");
  if (type !== "income" && type !== "expense") {
    errors.type = "Choose income or expense.";
  }

  const color = readString(formData, "color").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    errors.color = "Pick a color.";
  }

  const icon = readString(formData, "icon").trim();
  if (!CATEGORY_ICON_SLUGS.includes(icon as never)) {
    errors.icon = "Pick an icon.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      type: type === "income" ? "income" : "expense",
      color: color.toUpperCase(),
      icon,
    },
  };
}

/**
 * Parses the quick-add template form. Field rules mirror the transaction
 * form (the template's description and merchant are what land on every
 * logged transaction) plus a short unique-friendly name.
 */
export function parseTemplateForm(
  formData: FormData,
): ParseResult<TemplateFormValue> {
  const errors: FieldErrors = {};

  const name = readString(formData, "name").trim();
  if (name.length < 1) {
    errors.name = "Give the template a name.";
  } else if (name.length > 40) {
    errors.name = "Keep the name under 40 characters.";
  }

  const amount = parseAmountToMinor(readString(formData, "amount"));
  if (!amount.ok) {
    errors.amount = amount.message;
  }

  const type = readString(formData, "type");
  if (!isTransactionType(type)) {
    errors.type = "Choose income or expense.";
  }

  const categoryId = readString(formData, "category_id").trim();
  if (!isValidUuid(categoryId)) {
    errors.category_id = "Choose a category.";
  }

  const accountId = readString(formData, "account_id").trim();
  if (!isValidUuid(accountId)) {
    errors.account_id = "Choose an account.";
  }

  const descriptionRaw = readString(formData, "description").trim();
  let description: string | null = null;
  if (descriptionRaw.length > 0) {
    if (descriptionRaw.length > 200) {
      errors.description = "Keep the description under 200 characters.";
    } else {
      description = descriptionRaw;
    }
  }

  const merchantRaw = readString(formData, "merchant").trim();
  let merchant: string | null = null;
  if (merchantRaw.length > 0) {
    if (merchantRaw.length > 120) {
      errors.merchant = "Keep the merchant under 120 characters.";
    } else {
      merchant = merchantRaw;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      amountMinor: amount.ok ? amount.minor : 0,
      type: isTransactionType(type) ? type : "expense",
      categoryId,
      accountId,
      description,
      merchant,
    },
  };
}

export type AccountFormValue = {
  name: string;
  color: string;
  openingBalanceMinor: number;
};

export type TransferFormValue = {
  fromAccountId: string;
  toAccountId: string;
  amountMinor: number;
  date: string;
  note: string | null;
};

export function parseAccountForm(
  formData: FormData,
): ParseResult<AccountFormValue> {
  const errors: FieldErrors = {};

  const name = readString(formData, "name").trim();
  if (name.length < 1) {
    errors.name = "Give the account a name.";
  } else if (name.length > 40) {
    errors.name = "Keep the name under 40 characters.";
  }

  const color = readString(formData, "color").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    errors.color = "Pick a color.";
  }

  const balance = parseSignedAmountToMinor(
    readString(formData, "opening_balance"),
  );
  if (!balance.ok) {
    errors.opening_balance = balance.message;
  }

  if (Object.keys(errors).length > 0 || !balance.ok) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: { name, color, openingBalanceMinor: balance.minor },
  };
}

export function parseTransferForm(
  formData: FormData,
): ParseResult<TransferFormValue> {
  const errors: FieldErrors = {};

  const fromAccountId = readString(formData, "from_account_id").trim();
  if (!isValidUuid(fromAccountId)) {
    errors.from_account_id = "Choose an account.";
  }

  const toAccountId = readString(formData, "to_account_id").trim();
  if (!isValidUuid(toAccountId)) {
    errors.to_account_id = "Choose an account.";
  } else if (toAccountId === fromAccountId) {
    errors.to_account_id = "Choose a different account.";
  }

  const amount = parseAmountToMinor(readString(formData, "amount"));
  if (!amount.ok) {
    errors.amount = amount.message;
  }

  const date = readString(formData, "date").trim();
  if (!isValidDateString(date)) {
    errors.date = "Choose a valid date.";
  }

  const note = readString(formData, "note").trim();
  if (note.length > 200) {
    errors.note = "Keep the note under 200 characters.";
  }

  if (Object.keys(errors).length > 0 || !amount.ok) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      fromAccountId,
      toAccountId,
      amountMinor: amount.minor,
      date,
      note: note || null,
    },
  };
}

export type DebtFormValue = {
  direction: DebtDirection;
  personName: string;
  amountMinor: number;
  /** Null when the debt shouldn't change a balance. */
  accountId: string | null;
  note: string | null;
};

/** The debt form's choice for a debt that doesn't change a balance. */
export const NO_ACCOUNT = "none";

export type LinkedDebtFormValue = {
  personName: string;
  amountMinor: number;
};

export type SavingsGoalCreateValue = {
  name: string;
  targetAmountMinor: number;
  currentAmountMinor: number;
  color: string | null;
};

export type SavingsGoalUpdateValue = {
  name: string;
  targetAmountMinor: number;
  color: string | null;
};

export type SavingsGoalAdjustValue = {
  mode: "deposit" | "withdraw";
  amountMinor: number;
};

export function isDebtDirection(value: string): value is DebtDirection {
  return value === "owed_to_me" || value === "i_owe";
}

export function parseDebtForm(formData: FormData): ParseResult<DebtFormValue> {
  const errors: FieldErrors = {};

  const direction = readString(formData, "direction");
  if (!isDebtDirection(direction)) {
    errors.direction = "Choose Owed to Me or I Owe.";
  }

  const personName = readString(formData, "person_name").trim();
  if (personName.length < 1) {
    errors.person_name = "Enter a person's name.";
  } else if (personName.length > 80) {
    errors.person_name = "Keep the name under 80 characters.";
  }

  const amount = parseAmountToMinor(readString(formData, "amount"));
  if (!amount.ok) {
    errors.amount = amount.message;
  }

  const accountId = readString(formData, "account_id").trim();
  if (accountId !== NO_ACCOUNT && !isValidUuid(accountId)) {
    errors.account_id = "Choose an account.";
  }

  const noteRaw = readString(formData, "note").trim();
  let note: string | null = null;
  if (noteRaw.length > 0) {
    if (noteRaw.length > 200) {
      errors.note = "Keep the note under 200 characters.";
    } else {
      note = noteRaw;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      direction: isDebtDirection(direction) ? direction : "owed_to_me",
      personName,
      amountMinor: amount.ok ? amount.minor : 0,
      accountId: accountId === NO_ACCOUNT ? null : accountId,
      note,
    },
  };
}

export function parseLinkedDebtForm(
  formData: FormData,
  transactionType: TransactionType,
): ParseResult<LinkedDebtFormValue | null> {
  const createFlag = readString(formData, "create_debt").trim().toLowerCase();
  const isChecked =
    createFlag === "on" || createFlag === "true" || createFlag === "1";

  if (!isChecked || transactionType !== "expense") {
    return { ok: true, value: null };
  }

  const errors: FieldErrors = {};

  const personName = readString(formData, "debt_person_name").trim();
  if (personName.length < 1) {
    errors.debt_person_name = "Enter who owes you for this expense.";
  } else if (personName.length > 80) {
    errors.debt_person_name = "Keep the name under 80 characters.";
  }

  const amount = parseAmountToMinor(readString(formData, "debt_amount"));
  if (!amount.ok) {
    errors.debt_amount = amount.message;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      personName,
      amountMinor: amount.ok ? amount.minor : 0,
    },
  };
}

function parseOptionalGoalColor(
  raw: string,
  errors: FieldErrors,
): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (!/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    errors.color = "Pick a valid color.";
    return null;
  }
  return trimmed.toUpperCase();
}

export function parseSavingsGoalCreateForm(
  formData: FormData,
): ParseResult<SavingsGoalCreateValue> {
  const errors: FieldErrors = {};

  const name = readString(formData, "name").trim();
  if (name.length < 1) {
    errors.name = "Give the goal a name.";
  } else if (name.length > 60) {
    errors.name = "Keep the name under 60 characters.";
  }

  const target = parseAmountToMinor(readString(formData, "target_amount"));
  if (!target.ok) {
    errors.target_amount = target.message;
  }

  const current = parseNonNegativeAmountToMinor(
    readString(formData, "current_amount"),
  );
  if (!current.ok) {
    errors.current_amount = current.message;
  }

  const color = parseOptionalGoalColor(readString(formData, "color"), errors);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      targetAmountMinor: target.ok ? target.minor : 0,
      currentAmountMinor: current.ok ? current.minor : 0,
      color,
    },
  };
}

export function parseSavingsGoalUpdateForm(
  formData: FormData,
): ParseResult<SavingsGoalUpdateValue> {
  const errors: FieldErrors = {};

  const name = readString(formData, "name").trim();
  if (name.length < 1) {
    errors.name = "Give the goal a name.";
  } else if (name.length > 60) {
    errors.name = "Keep the name under 60 characters.";
  }

  const target = parseAmountToMinor(readString(formData, "target_amount"));
  if (!target.ok) {
    errors.target_amount = target.message;
  }

  const color = parseOptionalGoalColor(readString(formData, "color"), errors);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      targetAmountMinor: target.ok ? target.minor : 0,
      color,
    },
  };
}

export function parseSavingsGoalAdjustForm(
  formData: FormData,
): ParseResult<SavingsGoalAdjustValue> {
  const errors: FieldErrors = {};

  const mode = readString(formData, "mode");
  if (mode !== "deposit" && mode !== "withdraw") {
    errors.mode = "Choose deposit or withdraw.";
  }

  const amount = parseAmountToMinor(readString(formData, "amount"));
  if (!amount.ok) {
    errors.amount = amount.message;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      mode: mode === "withdraw" ? "withdraw" : "deposit",
      amountMinor: amount.ok ? amount.minor : 0,
    },
  };
}
