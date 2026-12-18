"use client";

export function PrintButton() {
  return (
    <button className="no-print mt-6 h-9 rounded-[10px] bg-accent px-3 text-sm text-white" onClick={() => window.print()}>
      Print or save as PDF
    </button>
  );
}
