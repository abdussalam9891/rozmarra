"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import type { AddItem } from "@/lib/add-data";
import type { DraftLine, Reconciliation } from "@/lib/bill-draft";
import { cn } from "@/lib/utils";
import { ItemLine } from "./item-line";
import { ItemVisual } from "./item-visual";
import { OtherItemForm } from "./other-item-form";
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
  const { createItem } = useBackend();
  const [query, setQuery] = useState("");
  const [creating, startCreate] = useTransition();
  // "Other item" was tapped: its "what was it?" form is open.
  const [naming, setNaming] = useState(false);
  // That tile is at the end of a long grid, so afterwards show the picked items (and their price) again.
  const [otherAdded, setOtherAdded] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (otherAdded) panelRef.current?.scrollIntoView({ block: "start" });
  }, [otherAdded]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const qtyById = useMemo(() => new Map(lines.map((l) => [l.itemId, l])), [lines]);

  const q = normalise(query);
  // People mix languages, so match the item's name in any of them.
  const namesOf = (i: AddItem) => [i.name, ...(i.aliases ?? [])].map(normalise);
  const visible = q ? items.filter((i) => namesOf(i).some((n) => n.includes(q))) : items;
  const exactMatch = q !== "" && items.some((i) => namesOf(i).includes(q));

  function closeNaming() {
    setNaming(false);
    setOtherAdded((n) => n + 1);
  }

  function addOther(other: AddItem, name: string) {
    const wanted = normalise(name);
    // No name given, or one we already have: no new item needed.
    const known = wanted === "" ? other : items.find((i) => namesOf(i).includes(wanted));
    if (known) {
      props.onTapItem(known);
      closeNaming();
    } else {
      create(name, props.categoryId ?? other.categoryId, closeNaming);
    }
  }

  function create(name: string, categoryId: string | null, done: () => void) {
    startCreate(async () => {
      try {
        const res = await createItem({ name, categoryId });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        props.onItemCreated(res.data);
        done();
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
        className="mx-5 flex h-[52px] items-center gap-3 rounded-[18px] bg-surface pr-4 pl-2.5 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-sunk text-ink-2">
          <Plus className="size-4" aria-hidden />
        </span>
        <span className="flex-1 text-left">
          {t.add.items}
          {lines.length > 0 && (
            <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-xs font-semibold text-paper tabular-nums">
              {lines.length}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "size-5 text-ink-3 transition-transform duration-[var(--dur-state)]",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {open && (
        <div id="items-panel" ref={panelRef} className="rz-enter flex scroll-mt-20 flex-col gap-3 px-5 pt-3">
          {lines.length > 0 && (
            <ul className="divide-y divide-line rounded-[18px] bg-surface px-3" aria-label={t.add.pickedItemsAria}>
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
              className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-3"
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
              className="h-12 rounded-[14px] border-transparent bg-surface pl-10 text-base placeholder:text-ink-3"
            />
          </div>

          <ul className="grid grid-flow-dense grid-cols-3 gap-2" aria-label={t.add.itemsAria}>
            {q !== "" && !exactMatch && (
              <li>
                <button
                  type="button"
                  onClick={() => create(query, props.categoryId, () => setQuery(""))}
                  disabled={creating}
                  className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-[18px] border border-dashed border-ink/25 p-2 text-center text-ink disabled:text-ink-3"
                >
                  <Plus className="size-6" aria-hidden />
                  <span className="line-clamp-2 text-[13px] leading-tight font-medium break-words">
                    {creating ? t.add.adding : t.add.addNew(query.trim())}
                  </span>
                </button>
              </li>
            )}
            {visible.map((item) => {
              const line = qtyById.get(item.id);
              return (
                <Fragment key={item.id}>
                  <li>
                    <button
                      type="button"
                      onClick={() => (item.isOther ? setNaming((o) => !o) : props.onTapItem(item))}
                      aria-expanded={item.isOther ? naming : undefined}
                      aria-label={
                        line ? t.add.itemPicked(item.name, `${line.qty} ${t.units[line.unit]}`) : item.name
                      }
                      className={cn(
                        "relative flex h-24 w-full flex-col items-center justify-center gap-1 rounded-[18px] bg-surface p-2 text-center transition-[scale,box-shadow] duration-[var(--dur-state)] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        line && "ring-[1.5px] ring-ink",
                      )}
                    >
                      <ItemVisual emoji={item.emoji} imageUrl={item.imageUrl} />
                      <span className="line-clamp-2 text-[13px] leading-tight">{item.name}</span>
                      {line && (
                        <span className="rz-select absolute top-1.5 right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-xs font-semibold text-paper tabular-nums">
                          {line.qty}
                        </span>
                      )}
                    </button>
                  </li>
                  {item.isOther && naming && (
                    <li className="col-span-3">
                      <OtherItemForm busy={creating} onAdd={(name) => addOther(item, name)} />
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ul>

          {visible.length === 0 && q === "" && (
            <p className="py-6 text-center text-[13px] text-ink-2">
              {t.add.noItems}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
