import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import crypto from 'node:crypto';

let cachedSql: NeonQueryFunction<false, false> | null = null;
let cachedUrl: string | null = null;
let schemaPromise: Promise<void> | null = null;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith('postgres://') || url.startsWith('postgresql://')));
}

export function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || (!url.startsWith('postgres://') && !url.startsWith('postgresql://'))) {
    const err = new Error('DATABASE_URL_MISSING');
    err.name = 'DatabaseNotConfiguredError';
    throw err;
  }
  if (!cachedSql || cachedUrl !== url) {
    cachedSql = neon(url);
    cachedUrl = url;
    schemaPromise = null;
  }
  return cachedSql;
}

export async function ensureSchema(): Promise<void> {
  const sql = getSql();
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS advisors (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL,
          organization TEXT NOT NULL DEFAULT '',
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS dossiers (
          id UUID PRIMARY KEY,
          advisor_id UUID NOT NULL REFERENCES advisors(id) ON DELETE CASCADE,
          tracking_code TEXT UNIQUE NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          client_name TEXT NOT NULL,
          client_email TEXT NOT NULL DEFAULT '',
          client_phone TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'nouveau'
            CHECK (status IN ('nouveau', 'en_cours', 'action_requise', 'en_verification', 'termine')),
          summary TEXT NOT NULL DEFAULT '',
          internal_note TEXT NOT NULL DEFAULT '',
          merit_score INTEGER NULL CHECK (merit_score >= 0 AND merit_score <= 100),
          due_date DATE NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        ALTER TABLE dossiers
        ADD COLUMN IF NOT EXISTS merit_score INTEGER NULL
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_dossiers_advisor_id
        ON dossiers (advisor_id, updated_at DESC)
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS dossier_steps (
          id UUID PRIMARY KEY,
          dossier_id UUID NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
          position INTEGER NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'en_attente'
            CHECK (status IN ('en_attente', 'en_cours', 'action_requise', 'terminee')),
          completed_at TIMESTAMPTZ NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_dossier_steps_dossier_id
        ON dossier_steps (dossier_id, position ASC)
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS dossier_documents (
          id UUID PRIMARY KEY,
          dossier_id UUID NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
          label TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'a_fournir'
            CHECK (status IN ('a_fournir', 'transmis', 'valide', 'a_corriger')),
          reference_url TEXT NOT NULL DEFAULT '',
          client_note TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_dossier_documents_dossier_id
        ON dossier_documents (dossier_id)
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS dossier_messages (
          id UUID PRIMARY KEY,
          dossier_id UUID NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
          author_role TEXT NOT NULL
            CHECK (author_role IN ('conseiller', 'client', 'systeme')),
          author_name TEXT NOT NULL,
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_dossier_messages_dossier_id
        ON dossier_messages (dossier_id, created_at ASC)
      `;
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  await schemaPromise;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateTrackingCode(): string {
  const bytes = crypto.randomBytes(8);
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    part2 += CODE_ALPHABET[bytes[i + 4] % CODE_ALPHABET.length];
  }
  return `CLD-${part1}-${part2}`;
}

export function normalizeTrackingCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function computeProgress(totalSteps: number, completedSteps: number): number {
  if (totalSteps <= 0) return 0;
  return Math.round((completedSteps / totalSteps) * 100);
}

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}
