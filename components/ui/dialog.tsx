"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  side = "center",
  title,
}: {
  className?: string;
  children: React.ReactNode;
  side?: "center" | "right";
  title: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-ink/20" />
      <DialogPrimitive.Content
        className={cn(
          "fixed z-50 bg-card shadow-sm outline-none",
          side === "right"
            ? "inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-line p-6"
            : "left-1/2 top-1/2 max-h-[85vh] w-[min(560px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[14px] border border-line p-6",
          className,
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <DialogPrimitive.Title className="font-serif text-2xl tracking-tight">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Close className="rounded-[8px] p-1 text-muted hover:bg-canvas" aria-label="Close">
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
