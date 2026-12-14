import type { PaymentMode, Unit } from "@/lib/bill-draft";
import type { ISODate, MonthKey } from "@/lib/dates";
import type { SpaceMember } from "@/lib/spaces";
import type { DemoCategory, DemoItem } from "./catalog";

export type DemoBillItem = {
  item_id: string;
  qty: number;
  unit: Unit;
  /** Line total in paise, like bill_items.price_paise. */
  price_paise: number | null;
};

/** Same columns as the bills table, with its items inside. */
export type DemoBill = {
  id: string;
  added_by: string;
  spent_on: ISODate;
  /** null = price missing */
  total_paise: number | null;
  category_id: string;
  payment_mode: PaymentMode;
  note: string | null;
  created_at: string;
  deleted: boolean;
  items: DemoBillItem[];
};

/** Same columns as space_budgets (whole-home rows only). */
export type DemoBudget = {
  /** The month it starts. */
  effective_from: MonthKey;
  /** null = switched off from that month. */
  amount_paise: number | null;
  include_fixed: boolean;
};

/** The demo's whole "database". Never changed in place: every write makes a new one. */
export type DemoDb = {
  /** Who the visitor is. */
  myId: string;
  members: SpaceMember[];
  categories: DemoCategory[];
  items: DemoItem[];
  bills: DemoBill[];
  budgets: DemoBudget[];
};
