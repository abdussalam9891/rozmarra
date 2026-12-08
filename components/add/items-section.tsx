"use client";

import { useMemo, useState, useTransition } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import { createItemAction } from "@/lib/actions/bills";
import type { AddItem } from "@/lib/add-data";
import { UNIT_LABELS, type DraftLine, type Reconciliation } from "@/lib/bill-draft";
import { cn } from "@/lib/utils";
import { ItemLine } from "./item-line";
import { ItemVisual } from "./item-visual";
import { ReconciliationNote } from "./reconciliation-note";

type Props = {
  open: boolean;
  onToggle: () => void;
  items: AddItem[];
  lines: DraftLine[];
  categoryId: string | null;
  reconciliation: Reconciliation;
  onTapItem: (item: AddItem) => void;
  onStep: (itemId: string, dir: 1 | -1) => void;
  onPriceChange: (itemId: string, text: string) => void;
  onItemCreated: (item: AddItem) => void;
  onUseItemsTotal: () => void;
};

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function ItemsSection(props: Props) {
  const { open, items, lines } = props;
  const t = useT();
  const [query, setQuery] = useState("");
  const [creating, startCreate] = useTransition();

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const qtyById = useMemo(() => new Map(lines.map((l) => [l.itemId, l])), [lines]);

  const q = normalise(query);
  const visible = q ? items.filter((i) => normalise(i.name).includes(q)) : items;
  const exactMatch = q !== "" && items.some((i) => normalise(i.name) === q);

  function addNewItem() {
    const name = query;
    startCreate(async () => {
      try {
        const res = await createItemAction({ name, categoryId: props.categoryId });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        props.onItemCreated(res.data);
        setQuery("");
      } catch {
        toast.error(t.add.itemOffline);
      }
    });
  }

  return (
    <section className="flex flex-col">
      <button
        type="button"
        onClick={props.onToggle}
        aria-expanded={open}
        aria-controls="items-panel"
        className="mx-4 flex h-12 items-center justify-between rounded-xl border border-dashed px-4 text-base active:bg-muted"
      >
        <span>
          {t.add.items}
          {lines.length > 0 && (
            <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              {lines.length}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn("size-5 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div id="items-panel" className="flex flex-col gap-3 px-4 pt-3">
          {lines.length > 0 && (
            <ul className="divide-y rounded-xl border px-3" aria-label={t.add.pickedItemsAria}>
              {lines.map((l) => {
                const item = byId.get(l.itemId);
                if (!item) return null;
                return (
                  <ItemLine
                    key={l.itemId}
                    item={item}
                    line={l}
                    onStep={(dir) => props.onStep(l.itemId, dir)}
                    onPriceChange={(t) => props.onPriceChange(l.itemId, t)}
                  />
                );
              })}
            </ul>
          )}

          <ReconciliationNote rec={props.reconciliation} onUseItemsTotal={props.onUseItemsTotal} />

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <label htmlFor="item_search" className="sr-only">
              {t.add.search}
            </label>
            <Input
              id="item_search"
              type="search"
              autoComplete="off"
              placeholder={t.add.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-12 pl-10 text-base"
            />
          </div>

          <ul className="grid grid-cols-3 gap-2" aria-label={t.add.itemsAria}>
            {q !== "" && !exactMatch && (
              <li>
                <button
                  type="button"
                  onClick={addNewItem}
                  disabled={creating}
                  className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary p-2 text-center text-primary active:bg-primary/10 disabled:opacity-60"
                >
                  <Plus className="size-6" aria-hidden />
                  <span className="line-clamp-2 text-xs font-medium break-all">
                    {creating ? t.add.adding : t.add.addNew(query.trim())}
                  </span>
                </button>
              </li>
            )}
            {visible.map((item) => {
              const line = qtyById.get(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => props.onTapItem(item)}
                    aria-label={
                      line ? t.add.itemPicked(item.name, `${line.qty} ${UNIT_LABELS[line.unit]}`) : item.name
                    }
                    className={cn(
                      "relative flex h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-colors active:bg-muted",
                      line && "border-primary bg-primary/5",
                    )}
                  >
                    <ItemVisual emoji={item.emoji} imageUrl={item.imageUrl} />
                    <span className="line-clamp-2 text-xs leading-tight">{item.name}</span>
                    {line && (
                      <span className="absolute top-1 right-1 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                        {line.qty}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {visible.length === 0 && q === "" && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t.add.noItems}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
