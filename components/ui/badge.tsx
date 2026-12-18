import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-canvas text-muted border-line",
  accent: "bg-accent-soft text-accent border-transparent",
  warning: "bg-warning-soft text-warning border-transparent",
  danger: "bg-red-50 text-danger border-transparent",
};

export function Badge({
  children,
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium", tones[tone], className)} {...props}>
      {children}
    </span>
  );
}
