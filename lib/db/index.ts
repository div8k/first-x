import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "@/lib/db/schema";
import { readInitialMode } from "@/lib/mode";
import { nowIso } from "@/lib/utils";

export type DB = BetterSQLite3Database<typeof schema>;

const MIGRATION = `
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY,
  mode TEXT NOT NULL,
  groq_model TEXT NOT NULL,
  request_cap INTEGER NOT NULL,
  currency TEXT NOT NULL,
  delivery_country TEXT NOT NULL,
  gifting_policy TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  simulate_failure INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS product_profiles (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  website TEXT NOT NULL,
  product_name TEXT NOT NULL,
  description TEXT NOT NULL,
  contract_value INTEGER,
  currency TEXT NOT NULL,
  geography TEXT NOT NULL,
  industries TEXT NOT NULL,
  company_size TEXT NOT NULL,
  gift_budget INTEGER NOT NULL,
  additional_context TEXT NOT NULL,
  intelligence TEXT,
  status TEXT NOT NULL,
  is_demo INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS target_accounts (
  id TEXT PRIMARY KEY,
  product_profile_id TEXT,
  name TEXT NOT NULL,
  website TEXT NOT NULL,
  location TEXT NOT NULL,
  industry TEXT NOT NULL,
  headquarters TEXT NOT NULL,
  estimated_size TEXT NOT NULL,
  description TEXT NOT NULL,
  developments TEXT NOT NULL,
  why_fit TEXT NOT NULL,
  buying_triggers TEXT NOT NULL,
  context TEXT NOT NULL,
  pipeline_stage TEXT NOT NULL,
  is_demo INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS prospects (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  seniority TEXT NOT NULL,
  buyer_role TEXT NOT NULL,
  location TEXT NOT NULL,
  buyer_fit TEXT NOT NULL,
  evidence_confidence TEXT NOT NULL,
  recommended_first_contact INTEGER NOT NULL,
  why_this_person TEXT NOT NULL,
  why_now TEXT NOT NULL,
  purchasing_role TEXT NOT NULL,
  pain_points TEXT NOT NULL,
  uncertainties TEXT NOT NULL,
  approval_status TEXT NOT NULL,
  research_status TEXT NOT NULL,
  identity_status TEXT NOT NULL,
  pipeline_stage TEXT NOT NULL,
  archived INTEGER NOT NULL,
  actual_spend INTEGER,
  outcome_note TEXT NOT NULL,
  is_demo INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_sources (
  id TEXT PRIMARY KEY,
  prospect_id TEXT,
  account_id TEXT,
  product_profile_id TEXT,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  published_at TEXT,
  retrieved_at TEXT NOT NULL,
  is_simulated INTEGER NOT NULL,
  query TEXT NOT NULL,
  identity_match TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS interests (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_summary TEXT NOT NULL,
  signal_count INTEGER NOT NULL,
  evidence_strength TEXT NOT NULL,
  confidence TEXT NOT NULL,
  identity_match TEXT NOT NULL,
  gifting_suitability TEXT NOT NULL,
  approval_status TEXT NOT NULL,
  is_demo INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS interest_evidence (
  id TEXT PRIMARY KEY,
  interest_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  independent INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS gift_concepts (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL,
  template_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  interest_id TEXT,
  interest_name TEXT NOT NULL,
  personalization TEXT NOT NULL,
  why_resonates TEXT NOT NULL,
  cost_min INTEGER NOT NULL,
  cost_max INTEGER NOT NULL,
  currency TEXT NOT NULL,
  customization TEXT NOT NULL,
  sourcing_query TEXT NOT NULL,
  thoughtfulness TEXT NOT NULL,
  appropriateness TEXT NOT NULL,
  awkwardness TEXT NOT NULL,
  risk_flags TEXT NOT NULL,
  note TEXT NOT NULL,
  free_alternative TEXT NOT NULL,
  weird_explanation TEXT NOT NULL,
  preview_type TEXT NOT NULL,
  preview_config TEXT NOT NULL,
  slot TEXT NOT NULL,
  shortlisted INTEGER NOT NULL,
  rejected INTEGER NOT NULL,
  selected INTEGER NOT NULL,
  active INTEGER NOT NULL,
  is_demo INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS vendor_options (
  id TEXT PRIMARY KEY,
  concept_id TEXT NOT NULL,
  title TEXT NOT NULL,
  merchant TEXT NOT NULL,
  url TEXT NOT NULL,
  price_label TEXT NOT NULL,
  currency TEXT NOT NULL,
  customization TEXT NOT NULL,
  shipping TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  estimated INTEGER NOT NULL,
  kind TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS outreach_drafts (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL,
  concept_id TEXT,
  format TEXT NOT NULL,
  tone TEXT NOT NULL,
  body TEXT NOT NULL,
  variants TEXT NOT NULL,
  gift_free INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL,
  concept_id TEXT,
  draft_id TEXT,
  checks TEXT NOT NULL,
  status TEXT NOT NULL,
  concerns TEXT NOT NULL,
  gifting_policy TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_cache (
  cache_key TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  query TEXT NOT NULL,
  response TEXT NOT NULL,
  entity_id TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS api_usage (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  operation TEXT NOT NULL,
  success INTEGER NOT NULL,
  status_code INTEGER,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  steps TEXT NOT NULL,
  error TEXT,
  entity_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

export function openDatabase(filename: string) {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }
  const sqlite = new Database(filename);
  if (filename !== ":memory:") sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(MIGRATION);
  const db = drizzle(sqlite, { schema });
  ensureSettings(db);
  return db;
}

export function purgeSamples(db: DB) {
  const sqlite = (db as unknown as { $client: { exec: (sql: string) => void } }).$client;
  sqlite.exec(`
    DELETE FROM vendor_options WHERE concept_id IN (SELECT id FROM gift_concepts WHERE is_demo = 1);
    DELETE FROM gift_concepts WHERE is_demo = 1;
    DELETE FROM interest_evidence WHERE interest_id IN (SELECT id FROM interests WHERE is_demo = 1);
    DELETE FROM interests WHERE is_demo = 1;
    DELETE FROM outreach_drafts WHERE prospect_id IN (SELECT id FROM prospects WHERE is_demo = 1);
    DELETE FROM approvals WHERE prospect_id IN (SELECT id FROM prospects WHERE is_demo = 1);
    DELETE FROM research_sources WHERE is_simulated = 1
      OR prospect_id IN (SELECT id FROM prospects WHERE is_demo = 1)
      OR account_id IN (SELECT id FROM target_accounts WHERE is_demo = 1)
      OR product_profile_id IN (SELECT id FROM product_profiles WHERE is_demo = 1);
    DELETE FROM prospects WHERE is_demo = 1;
    DELETE FROM target_accounts WHERE is_demo = 1;
    DELETE FROM product_profiles WHERE is_demo = 1;
    DELETE FROM activity_logs WHERE type = 'demo' OR message LIKE '%simulated%' OR message LIKE '%sample account%';
  `);
  const existing = db.select().from(schema.settings).all()[0];
  if (existing?.mode === "demo") {
    db.update(schema.settings).set({ mode: readInitialMode(), updatedAt: nowIso() }).where(eq(schema.settings.id, 1)).run();
  }
}

export function ensureSettings(db: DB) {
  purgeSamples(db);
  const existing = db.select().from(schema.settings).all()[0];
  if (existing) return;
  const mode = readInitialMode();
  db.insert(schema.settings)
    .values({
      id: 1,
      mode,
      groqModel: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      requestCap: 40,
      currency: "CAD",
      deliveryCountry: "Canada",
      giftingPolicy: "unknown",
      userName: "Div",
      userRole: "Account Executive",
      simulateFailure: false,
      updatedAt: nowIso(),
    })
    .run();
}

const globalForDb = globalThis as unknown as { __firstx?: DB; __firstxPurged?: boolean };

export function getDb() {
  if (!globalForDb.__firstx) {
    const filename = path.join(process.cwd(), "data", "firstx.sqlite");
    globalForDb.__firstx = openDatabase(filename);
    globalForDb.__firstxPurged = true;
  } else if (!globalForDb.__firstxPurged) {
    purgeSamples(globalForDb.__firstx);
    globalForDb.__firstxPurged = true;
  }
  return globalForDb.__firstx;
}

export function resetSingleton() {
  globalForDb.__firstx = undefined;
}
