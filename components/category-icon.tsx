import {
  BookOpen,
  Fuel,
  House,
  LeafyGreen,
  Lightbulb,
  Milk,
  Pill,
  Shapes,
  ShoppingBag,
  ShoppingBasket,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Built-in categories get a lucide icon, and one muted colour for their Insights bar.
 * Matched on the category's emoji, which is unique among the built-ins
 * (supabase/migrations/…_seed_globals.sql) and needs no extra data. Custom
 * categories with other emoji keep their emoji.
 */
const BUILT_IN: Record<string, { Icon: LucideIcon; tone: string }> = {
  "🛒": { Icon: ShoppingBasket, tone: "var(--cat-forest)" },
  "🥛": { Icon: Milk, tone: "var(--cat-slate)" },
  "🥬": { Icon: LeafyGreen, tone: "var(--cat-olive)" },
  "🍔": { Icon: UtensilsCrossed, tone: "var(--cat-clay)" },
  "💡": { Icon: Lightbulb, tone: "var(--cat-ochre)" },
  "⛽": { Icon: Fuel, tone: "var(--cat-teal)" },
  "🛍": { Icon: ShoppingBag, tone: "var(--cat-rose)" },
  "💊": { Icon: Pill, tone: "var(--cat-plum)" },
  "📚": { Icon: BookOpen, tone: "var(--cat-sand)" },
  "🏠": { Icon: House, tone: "var(--cat-ink)" },
  "➕": { Icon: Shapes, tone: "var(--cat-stone)" },
};

/** Strip the emoji variation selector, so "🛍️" and "🛍" match. */
export function categoryLook(emoji: string) {
  return BUILT_IN[emoji.replace(/️/g, "")] ?? null;
}

/** The category's colour, for bars and dots. Custom categories use stone. */
export function categoryTone(emoji: string): string {
  return categoryLook(emoji)?.tone ?? "var(--cat-stone)";
}

type Props = {
  emoji: string;
  /** Box it sits in, in px. The icon is 60% of it. */
  size?: number;
  /** On a selected tile or chip: takes the colour of the label next to it. */
  inverted?: boolean;
  className?: string;
};

/** One style for all: an ink line icon, nothing behind it. */
export function CategoryIcon({ emoji, size = 36, inverted = false, className }: Props) {
  const look = categoryLook(emoji);
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center transition-colors duration-[var(--dur-state)]",
        !inverted && "text-ink",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {look ? (
        <look.Icon style={{ width: size * 0.6, height: size * 0.6 }} strokeWidth={1.6} />
      ) : (
        <span style={{ fontSize: size * 0.5, lineHeight: 1 }}>{emoji}</span>
      )}
    </span>
  );
}
