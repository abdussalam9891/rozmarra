import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** What is wrong, next to where it is wrong. The icon says "error" without relying on the colour. */
export function FieldError({ className, children, ...props }: React.ComponentProps<"p">) {
  return (
    <p className={cn("flex items-start gap-1.5 text-[13px] font-medium text-danger", className)} {...props}>
      {/* 1lh: centred on the first line, whatever the text size. */}
      <CircleAlert className="h-[1lh] w-[1.15em] shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
