export function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-7 w-7 text-accent" aria-hidden="true">
        <rect x="4" y="4" width="10" height="10" rx="1.5" fill="currentColor" />
        <rect x="18" y="18" width="10" height="10" rx="1.5" fill="currentColor" />
        <rect x="18" y="4" width="10" height="10" rx="1.5" fill="currentColor" opacity="0.35" />
        <rect x="4" y="18" width="10" height="10" rx="1.5" fill="currentColor" opacity="0.35" />
      </svg>
      <span className="font-serif text-[1.35rem] leading-none tracking-tight">First X</span>
    </div>
  );
}
