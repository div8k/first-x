"use client";

import { motion } from "framer-motion";
import type { PreviewConfig, PreviewType } from "@/types/domain";

export function ConceptPreview({
  type,
  config,
  large = false,
}: {
  type: PreviewType;
  config: PreviewConfig;
  large?: boolean;
}) {
  const primary = config.primary || "#245745";
  const secondary = config.secondary || "#F4F1EA";
  const jersey = type === "jersey";
  return (
    <svg
      viewBox={jersey ? "0 0 360 480" : "0 0 320 220"}
      className={`${jersey ? (large ? "h-[440px]" : "h-80") : "h-48"} w-full rounded-[12px] bg-[#F4F3EF]`}
      role="img"
      aria-label="Concept preview"
    >
      {jersey ? (
        <Jersey
          primary={primary}
          secondary={secondary}
          surname={config.surname || "NAME"}
          number={config.number || "22"}
        />
      ) : null}
      {type === "framed" ? <Frame title={config.title} subtitle={config.subtitle} primary={primary} /> : null}
      {type === "coffee" ? <Coffee title={config.title} primary={primary} /> : null}
      {type === "golf" ? <Golf initials={config.initials} primary={primary} /> : null}
      {type === "vinyl" ? <Vinyl title={config.title} primary={primary} /> : null}
      {type === "notebook" ? <Notebook initials={config.initials} primary={primary} /> : null}
      {type === "running" ? <Running title={config.title} primary={primary} /> : null}
      {type === "circuit" ? <Circuit primary={primary} title={config.title} /> : null}
      {type === "giftbox" ? <GiftBox initials={config.initials} primary={primary} title={config.title} /> : null}
    </svg>
  );
}

function Jersey({
  primary,
  secondary,
  surname,
  number,
}: {
  primary: string;
  secondary: string;
  surname: string;
  number: string;
}) {
  const shade = `shade-${surname.replace(/[^a-z0-9]/gi, "")}-${number}`;
  return (
    <g>
      <defs>
        <linearGradient id={shade} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="42%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <ellipse cx="180" cy="452" rx="92" ry="10" fill="#151515" opacity="0.06" />
      <path d="M108 132 L46 186 L74 232 L128 184 Z" fill={primary} />
      <path d="M252 132 L314 186 L286 232 L232 184 Z" fill={primary} />
      <path d="M62 196 L86 224" stroke={secondary} strokeWidth="7" strokeLinecap="round" />
      <path d="M298 196 L274 224" stroke={secondary} strokeWidth="7" strokeLinecap="round" />
      <path
        d="M112 108 C112 78 140 58 180 58 C220 58 248 78 248 108 L256 392 C256 418 220 434 180 434 C140 434 104 418 104 392 Z"
        fill={primary}
      />
      <path
        d="M112 108 C112 78 140 58 180 58 C220 58 248 78 248 108 L256 392 C256 418 220 434 180 434 C140 434 104 418 104 392 Z"
        fill={`url(#${shade})`}
      />
      <path d="M148 86 Q180 118 212 86" fill="none" stroke={secondary} strokeWidth="7" strokeLinecap="round" />
      <path d="M124 118 H236" stroke={secondary} strokeWidth="8" opacity="0.85" />
      <path d="M118 360 H242" stroke={secondary} strokeWidth="10" opacity="0.9" />
      <motion.text
        key={`${surname}-name`}
        x="180"
        y="168"
        textAnchor="middle"
        fill={secondary}
        fontSize="18"
        letterSpacing="3"
        fontFamily="ui-sans-serif, system-ui"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        {surname.slice(0, 12)}
      </motion.text>
      <motion.text
        key={number}
        x="180"
        y="300"
        textAnchor="middle"
        fill={secondary}
        fontSize="108"
        fontFamily="ui-sans-serif, system-ui"
        fontWeight="500"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {number.slice(0, 3)}
      </motion.text>
    </g>
  );
}

function Frame({ title, subtitle, primary }: { title: string; subtitle: string; primary: string }) {
  return (
    <g>
      <rect x="78" y="28" width="164" height="150" rx="3" fill="#E6E0D4" />
      <rect x="90" y="40" width="140" height="112" fill="#FBFAF7" />
      <path d="M108 128 C124 84, 154 96, 172 74 S210 82, 220 58" fill="none" stroke={primary} strokeWidth="1.6" />
      <text x="160" y="192" textAnchor="middle" fontSize="11" fill="#151515" fontFamily="Georgia, serif">{title.slice(0, 28)}</text>
      <text x="160" y="208" textAnchor="middle" fontSize="9" fill="#71717A">{subtitle.slice(0, 32)}</text>
    </g>
  );
}

function Coffee({ title, primary }: { title: string; primary: string }) {
  return (
    <g>
      <rect x="116" y="36" width="88" height="132" rx="10" fill={primary} />
      <rect x="126" y="72" width="68" height="40" rx="3" fill="#F6F1E8" />
      <text x="160" y="96" textAnchor="middle" fontSize="9" fill="#151515" fontFamily="Georgia, serif">{title.slice(0, 16)}</text>
      <path d="M204 70 h14 a18 18 0 0 1 0 36 h-14" fill="none" stroke={primary} strokeWidth="5" />
    </g>
  );
}

function Golf({ initials, primary }: { initials: string; primary: string }) {
  return (
    <g>
      <circle cx="124" cy="110" r="30" fill="#F7F6F2" stroke={primary} strokeWidth="1.5" />
      <text x="124" y="115" textAnchor="middle" fontSize="13" fill={primary}>{initials}</text>
      <circle cx="196" cy="118" r="24" fill="#F7F6F2" stroke={primary} strokeWidth="1.5" />
      <path d="M220 70 v78" stroke={primary} strokeWidth="2.5" />
    </g>
  );
}

function Vinyl({ title, primary }: { title: string; primary: string }) {
  return (
    <g>
      <circle cx="160" cy="104" r="68" fill="#1A1A1A" />
      <circle cx="160" cy="104" r="46" fill="none" stroke="#2C2C2C" strokeWidth="10" />
      <circle cx="160" cy="104" r="16" fill={primary} />
      <circle cx="160" cy="104" r="3" fill="#F4F1EA" />
      <text x="160" y="196" textAnchor="middle" fontSize="11" fill="#151515">{title.slice(0, 26)}</text>
    </g>
  );
}

function Notebook({ initials, primary }: { initials: string; primary: string }) {
  return (
    <g>
      <rect x="108" y="32" width="108" height="150" rx="4" fill={primary} />
      <rect x="120" y="32" width="6" height="150" fill="#F4F1EA" opacity="0.35" />
      <text x="170" y="118" textAnchor="middle" fill="#F4F1EA" fontSize="28" fontFamily="Georgia, serif">{initials}</text>
    </g>
  );
}

function Running({ title, primary }: { title: string; primary: string }) {
  return (
    <g>
      <rect x="64" y="36" width="192" height="132" fill="#FBFAF7" stroke="#E7E5E0" />
      <path d="M82 140 C108 96, 132 118, 154 82 S204 74, 236 54" fill="none" stroke={primary} strokeWidth="2" />
      <text x="160" y="196" textAnchor="middle" fontSize="12" fontFamily="Georgia, serif">{title.slice(0, 28)}</text>
    </g>
  );
}

function Circuit({ primary, title }: { primary: string; title: string }) {
  return (
    <g>
      <path d="M64 140 H130 V70 H250 V160 H170 V110 H96 V168 H64 Z" fill="none" stroke={primary} strokeWidth="5" strokeLinejoin="round" />
      <text x="160" y="200" textAnchor="middle" fontSize="12">{title.slice(0, 24)}</text>
    </g>
  );
}

function GiftBox({ initials, primary, title }: { initials: string; primary: string; title: string }) {
  return (
    <g>
      <rect x="96" y="86" width="128" height="84" rx="3" fill={primary} />
      <rect x="96" y="68" width="128" height="22" fill="#1B3E31" />
      <rect x="152" y="68" width="16" height="102" fill="#F4F1EA" />
      <text x="160" y="196" textAnchor="middle" fontSize="12" fontFamily="Georgia, serif">{title.slice(0, 28) || initials}</text>
    </g>
  );
}
