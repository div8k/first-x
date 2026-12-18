"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Box,
  CheckCheck,
  Gift,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { Wordmark } from "@/components/layout/wordmark";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";
import type { Mode, ProviderStatus, Settings as SettingsType } from "@/types/domain";

const workspace = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/research", label: "New Research", icon: Search },
  { href: "/prospects", label: "Prospects", icon: Users },
  { href: "/gift-studio", label: "Gift Studio", icon: Gift },
  { href: "/approvals", label: "Approvals", icon: CheckCheck },
  { href: "/activity", label: "Activity", icon: Activity },
];

const configuration = [
  { href: "/product", label: "My Product", icon: Box },
  { href: "/settings", label: "Settings", icon: Settings },
];

const crumbs: Record<string, string[]> = {
  "/": ["Workspace", "Overview"],
  "/research": ["Workspace", "New Research"],
  "/prospects": ["Workspace", "Prospects"],
  "/gift-studio": ["Workspace", "Gift Studio"],
  "/approvals": ["Workspace", "Approvals"],
  "/activity": ["Workspace", "Activity"],
  "/product": ["Configuration", "My Product"],
  "/settings": ["Configuration", "Settings"],
};

function modeTone(mode: Mode) {
  if (mode === "live") return "accent" as const;
  if (mode === "assisted") return "warning" as const;
  return "warning" as const;
}

export function Shell({
  settings,
  status,
  usage,
  children,
}: {
  settings: SettingsType;
  status: ProviderStatus;
  usage: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (pathname.startsWith("/brief")) return <div className="min-h-screen bg-white">{children}</div>;

  const trail = Object.entries(crumbs).find(([href]) => (href === "/" ? pathname === "/" : pathname.startsWith(href)))?.[1] ?? ["Workspace"];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="no-print sticky top-0 hidden h-screen border-r border-line bg-card md:flex md:flex-col">
        <Sidebar settings={settings} status={status} usage={usage} pathname={pathname} />
      </aside>
      <div className="min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-card/90 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-[8px] p-1 md:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <p className="truncate text-sm text-muted">
              {trail.map((item, index) => (
                <span key={item}>
                  {index > 0 ? <span className="px-1.5 text-line">/</span> : null}
                  <span className={index === trail.length - 1 ? "text-ink" : ""}>{item}</span>
                </span>
              ))}
            </p>
          </div>
          <Link href="/research" className="inline-flex h-9 items-center rounded-[10px] bg-accent px-3 text-sm font-medium text-white hover:bg-accent-hover">
            Find my first conversation
          </Link>
        </header>
        <main className="px-4 py-8 md:px-8">{children}</main>
      </div>
      {open ? (
        <div className="fixed inset-0 z-30 bg-ink/20 md:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 bg-card" onClick={(event) => event.stopPropagation()}>
            <div className="flex justify-end p-3">
              <button aria-label="Close navigation" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <Sidebar settings={settings} status={status} usage={usage} pathname={pathname} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Sidebar({
  settings,
  status,
  usage,
  pathname,
  onNavigate,
}: {
  settings: SettingsType;
  status: ProviderStatus;
  usage: number;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col px-3 py-5">
      <div className="px-2">
        <Wordmark />
      </div>
      <Link
        href="/research"
        onClick={onNavigate}
        className="mx-2 mt-5 inline-flex h-9 items-center justify-center rounded-[10px] bg-accent text-sm font-medium text-white hover:bg-accent-hover"
      >
        Find my first conversation
      </Link>
      <nav className="mt-6 min-h-0 flex-1 overflow-y-auto" aria-label="Workspace">
        <p className="px-2 text-[11px] uppercase tracking-[0.14em] text-muted">Workspace</p>
        <ul className="mt-2 space-y-1">
          {workspace.map((item) => (
            <NavItem key={item.href} {...item} active={item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)} onNavigate={onNavigate} />
          ))}
        </ul>
        <p className="mt-6 px-2 text-[11px] uppercase tracking-[0.14em] text-muted">Configuration</p>
        <ul className="mt-2 space-y-1">
          {configuration.map((item) => (
            <NavItem key={item.href} {...item} active={pathname.startsWith(item.href)} onNavigate={onNavigate} />
          ))}
        </ul>
      </nav>
      <div className="mt-auto rounded-[12px] border border-line p-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-xs font-medium text-accent">{initials(settings.userName)}</div>
          <div>
            <p className="text-sm">{settings.userName}</p>
            <p className="text-xs text-muted">{settings.userRole}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Badge tone={modeTone(settings.mode)} data-testid="mode-indicator">
            {settings.mode === "demo" ? "Demo" : settings.mode === "assisted" ? "Assisted" : "Live"}
          </Badge>
          <span className="text-[11px] text-muted">{usage}/{settings.requestCap} calls</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-muted" data-testid="api-status">
          Groq {status.groq ? "connected" : "not configured"}
          <br />
          Tavily {status.tavily ? "connected" : "not configured"}
        </p>
      </div>
    </div>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onNavigate}
        className={`flex h-9 items-center gap-2 rounded-[10px] px-2 text-sm ${active ? "bg-accent-soft font-medium text-accent" : "text-ink hover:bg-canvas"}`}
      >
        <Icon className="h-4 w-4" />
        {label}
      </Link>
    </li>
  );
}
