"use client";

import { Toaster } from "sonner";

export function ToastProvider() {
  return <Toaster theme="light" position="bottom-right" toastOptions={{ className: "text-sm" }} />;
}
