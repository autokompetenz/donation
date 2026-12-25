import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  isDatabaseConfigured,
  getSql,
  ensureSchema,
  generateTrackingCode,
  normalizeTrackingCode,
  isValidUuid,
  computeProgress,
  sanitizeHttpUrl,
} from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  createSessionToken,
  requireAdvisor,
  createRateLimiter,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  subscribeClientStream,
  subscribeAdvisorStream,
  broadcastDossierChange,
} from './server/realtime.ts';
import { seedSampleDossiers } from './server/seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  organization: z.string().trim().max(120).optional().default(''),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

const dossierStatusSchema = z.enum([
  'nouveau',
  'en_cours',
  'action_requise',
  'en_verification',
  'termine',
]);

const stepStatusSchema = z.enum([
  'en_attente',
  'en_cours',
  'action_requise',
  'terminee',
]);

const documentStatusSchema = z.enum([
  'a_fournir',
  'transmis',
  'valide',
  'a_corriger',
]);

const createDossierSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80),
  clientName: z.string().trim().min(2).max(120),
  clientEmail: z.string().trim().max(160).optional().default(''),
  clientPhone: z.string().trim().max(40).optional().default(''),
  summary: z.string().trim().max(1500).optional().default(''),
  internalNote: z.string().trim().max(2000).optional().default(''),
  meritScore: z.number().int().min(0).max(100).nullable().optional(),
  dueDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  initialSteps: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  initialDocuments: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
});

const updateDossierSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  clientName: z.string().trim().min(2).max(120).optional(),
  clientEmail: z.string().trim().max(160).optional(),
  clientPhone: z.string().trim().max(40).optional(),
  status: dossierStatusSchema.optional(),
  summary: z.string().trim().max(1500).optional(),
  internalNote: z.string().trim().max(2000).optional(),
  meritScore: z.number().int().min(0).max(100).nullable().optional(),
  dueDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

const createStepSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(600).optional().default(''),
  status: stepStatusSchema.optional().default('en_attente'),
});

const updateStepSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(600).optional(),
  status: stepStatusSchema.optional(),
});

const createDocumentSchema = z.object({
  label: z.string().trim().min(2).max(160),
  description: z.string().trim().max(600).optional().default(''),
});

const updateDocumentAdvisorSchema = z.object({
  label: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(600).optional(),
  status: documentStatusSchema.optional(),
  referenceUrl: z.string().trim().max(500).optional(),
});

const updateDocumentClientSchema = z.object({
  status: z.enum(['transmis', 'a_fournir']),
  referenceUrl: z.string().trim().max(500).optional().default(''),
  clientNote: z.string().trim().max(500).optional().default(''),
});

const messageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  authorName: z.string().trim().min(1).max(120).optional(),
});

function toIsoDate(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val);
  return str.slice(0, 10);
}

function toIsoTimestamp(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  return String(val ?? new Date().toISOString());
}

function mapStep(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    dossierId: String(row.dossier_id),
    position: Number(row.position),
    title: String(row.title),
    description: String(row.description ?? ''),
    status: String(row.status),
    completedAt: row.completed_at ? toIsoTimestamp(row.completed_at) : null,
    createdAt: toIsoTimestamp(row.created_at),
  };
}

function mapDocument(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    dossierId: String(row.dossier_id),
    label: String(row.label),
    description: String(row.description ?? ''),
    status: String(row.status),
    referenceUrl: sanitizeHttpUrl(String(row.reference_url ?? '')),
    clientNote: String(row.client_note ?? ''),
    updatedAt: toIsoTimestamp(row.updated_at),
  };
}

function mapMessage(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    dossierId: String(row.dossier_id),
    authorRole: String(row.author_role),
    authorName: String(row.author_name),
    body: String(row.body),
    createdAt: toIsoTimestamp(row.created_at),
  };
}

async function requireDbReady(_req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      configured: false,
      error: 'Base de données Neon non configurée. Ajoutez la variable secrète DATABASE_URL dans les paramètres.',
    });
    return;
  }
  try {
    await ensureSchema();
    next();
  } catch (err) {
    console.error('Database initialization error:', err instanceof Error ? err.message : err);
    res.status(503).json({
      configured: true,
      error: 'Impossible de joindre la base de données Neon. Vérifiez la variable DATABASE_URL.',
    });
  }
}

async function loadAdvisorDossier(advisorId: string, dossierId: string) {
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM dossiers
    WHERE id = ${dossierId} AND advisor_id = ${advisorId}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const d = rows[0] as Record<string, unknown>;

  const [stepsRows, docsRows, msgRows] = await Promise.all([
    sql`SELECT * FROM dossier_steps WHERE dossier_id = ${dossierId} ORDER BY position ASC, created_at ASC`,
    sql`SELECT * FROM dossier_documents WHERE dossier_id = ${dossierId} ORDER BY updated_at DESC`,
    sql`SELECT * FROM dossier_messages WHERE dossier_id = ${dossierId} ORDER BY created_at ASC`,
  ]);

  const steps = stepsRows.map((r) => mapStep(r as Record<string, unknown>));
  const documents = docsRows.map((r) => mapDocument(r as Record<string, unknown>));
  const messages = msgRows.map((r) => mapMessage(r as Record<string, unknown>));
  const completedSteps = steps.filter((s) => s.status === 'terminee').length;
  const pendingDocs = documents.filter((doc) => doc.status === 'a_fournir' || doc.status === 'a_corriger').length;

  return {
    id: String(d.id),
    trackingCode: String(d.tracking_code),
    title: String(d.title),
    category: String(d.category),
    clientName: String(d.client_name),
    clientEmail: String(d.client_email ?? ''),
    clientPhone: String(d.client_phone ?? ''),
    status: String(d.status),
    summary: String(d.summary ?? ''),
    internalNote: String(d.internal_note ?? ''),
    meritScore: d.merit_score === null || d.merit_score === undefined ? null : Number(d.merit_score),
    dueDate: toIsoDate(d.due_date),
    progressPercent: computeProgress(steps.length, completedSteps),
    totalSteps: steps.length,
    completedSteps,
    pendingDocs,
    createdAt: toIsoTimestamp(d.created_at),
    updatedAt: toIsoTimestamp(d.updated_at),
    steps,
    documents,
    messages,
  };
}

async function touchDossier(dossierId: string): Promise<void> {
  const sql = getSql();
  await sql`UPDATE dossiers SET updated_at = NOW() WHERE id = ${dossierId}`;
}

function sendUnexpectedError(res: Response, err: unknown, fallbackMessage: string): void {
  console.error(fallbackMessage, err instanceof Error ? err.message : err);
  res.status(500).json({ error: fallbackMessage });
}

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

const authRateLimit = createRateLimiter(60_000, 20);
const lookupRateLimit = createRateLimiter(60_000, 40);

// Health endpoint (works even without DATABASE_URL)
app.get('/api/health', async (_req: Request, res: Response) => {
  if (!isDatabaseConfigured()) {
    res.json({ databaseConfigured: false, databaseReady: false });
    return;
  }
  try {
    await ensureSchema();
    res.json({ databaseConfigured: true, databaseReady: true });
  } catch {
    res.json({
      databaseConfigured: true,
      databaseReady: false,
      error: 'Connexion à Neon impossible. Vérifiez la valeur de DATABASE_URL.',
    });
  }
});

// Advisor Auth routes
app.post('/api/auth/register', authRateLimit, requireDbReady, async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez renseigner un nom, un e-mail valide et un mot de passe (8 caractères minimum).' });
    return;
  }
  try {
    const sql = getSql();
    const email = parsed.data.email.toLowerCase();
    const existing = await sql`SELECT id FROM advisors WHERE email = ${email} LIMIT 1`;
    if (existing.length > 0) {
      res.status(409).json({ error: 'Un compte conseiller existe déjà avec cet e-mail.' });
      return;
    }
    const id = crypto.randomUUID();
    const passwordHash = hashPassword(parsed.data.password);
    const rows = await sql`
      INSERT INTO advisors (id, name, organization, email, password_hash)
      VALUES (${id}, ${parsed.data.name}, ${parsed.data.organization}, ${email}, ${passwordHash})
      RETURNING id, name, organization, email, created_at
    `;
    const row = rows[0] as Record<string, unknown>;
    const user = {
      id: String(row.id),
      name: String(row.name),
      organization: String(row.organization ?? ''),
      email: String(row.email),
      createdAt: toIsoTimestamp(row.created_at),
    };
    const token = createSessionToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de créer le compte conseiller.');
  }
});

app.post('/api/auth/login', authRateLimit, requireDbReady, async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Identifiants invalides.' });
    return;
  }
  try {
    const sql = getSql();
    const email = parsed.data.email.toLowerCase();
    const rows = await sql`
      SELECT id, name, organization, email, password_hash, created_at
      FROM advisors
      WHERE email = ${email}
      LIMIT 1
    `;
    if (rows.length === 0) {
      res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
      return;
    }
    const row = rows[0] as Record<string, unknown>;
    const ok = verifyPassword(parsed.data.password, String(row.password_hash));
    if (!ok) {
      res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
      return;
    }
    const user = {
      id: String(row.id),
      name: String(row.name),
      organization: String(row.organization ?? ''),
      email: String(row.email),
      createdAt: toIsoTimestamp(row.created_at),
    };
    const token = createSessionToken(user);
    res.json({ token, user });
  } catch (err) {
    sendUnexpectedError(res, err, 'Connexion impossible pour le moment.');
  }
});

app.get('/api/auth/me', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, organization, email, created_at
      FROM advisors
      WHERE id = ${req.advisor!.sub}
      LIMIT 1
    `;
    if (rows.length === 0) {
      res.status(401).json({ error: 'Compte introuvable.' });
      return;
    }
    const row = rows[0] as Record<string, unknown>;
    res.json({
      user: {
        id: String(row.id),
        name: String(row.name),
        organization: String(row.organization ?? ''),
        email: String(row.email),
        createdAt: toIsoTimestamp(row.created_at),
      },
    });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de récupérer le profil.');
  }
});

// Advisor real-time SSE stream
app.get('/api/dossiers/stream', requireAdvisor, (req: AuthenticatedRequest, res: Response) => {
  subscribeAdvisorStream(req.advisor!.sub, res);
});

// Advisor list dossiers
app.get('/api/dossiers', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sql = getSql();
    const advisorId = req.advisor!.sub;
    const rows = await sql`
      SELECT
        d.*,
        COUNT(DISTINCT s.id)::int AS total_steps,
        COUNT(DISTINCT s.id) FILTER (WHERE s.status = 'terminee')::int AS completed_steps,
        COUNT(DISTINCT doc.id) FILTER (WHERE doc.status IN ('a_fournir', 'a_corriger'))::int AS pending_docs
      FROM dossiers d
      LEFT JOIN dossier_steps s ON s.dossier_id = d.id
      LEFT JOIN dossier_documents doc ON doc.dossier_id = d.id
      WHERE d.advisor_id = ${advisorId}
      GROUP BY d.id
      ORDER BY d.updated_at DESC
    `;

    const dossiers = rows.map((raw) => {
      const r = raw as Record<string, unknown>;
      const totalSteps = Number(r.total_steps ?? 0);
      const completedSteps = Number(r.completed_steps ?? 0);
      return {
        id: String(r.id),
        trackingCode: String(r.tracking_code),
        title: String(r.title),
        category: String(r.category),
        clientName: String(r.client_name),
        clientEmail: String(r.client_email ?? ''),
        clientPhone: String(r.client_phone ?? ''),
        status: String(r.status),
        summary: String(r.summary ?? ''),
        internalNote: String(r.internal_note ?? ''),
        meritScore: r.merit_score === null || r.merit_score === undefined ? null : Number(r.merit_score),
        dueDate: toIsoDate(r.due_date),
        progressPercent: computeProgress(totalSteps, completedSteps),
        totalSteps,
        completedSteps,
        pendingDocs: Number(r.pending_docs ?? 0),
        createdAt: toIsoTimestamp(r.created_at),
        updatedAt: toIsoTimestamp(r.updated_at),
      };
    });

    res.json({ dossiers });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de charger les dossiers.');
  }
});

// Explicit opt-in sample seed
app.post('/api/dossiers/seed', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const codes = await seedSampleDossiers(req.advisor!.sub, req.advisor!.name);
    for (const code of codes) {
      broadcastDossierChange(code, req.advisor!.sub, 'seed');
    }
    res.status(201).json({ created: codes.length, trackingCodes: codes });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de créer les dossiers d’exemple.');
  }
});

// Advisor create dossier
app.post('/api/dossiers', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = createDossierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Vérifiez les champs obligatoires du dossier.' });
    return;
  }
  try {
    const sql = getSql();
    const id = crypto.randomUUID();
    const trackingCode = generateTrackingCode();
    const data = parsed.data;
    const dueDate = data.dueDate ?? null;
    const meritScore = data.meritScore ?? null;

    await sql`
      INSERT INTO dossiers (
        id, advisor_id, tracking_code, title, category, client_name,
        client_email, client_phone, status, summary, internal_note, merit_score, due_date
      ) VALUES (
        ${id}, ${req.advisor!.sub}, ${trackingCode}, ${data.title}, ${data.category},
        ${data.clientName}, ${data.clientEmail}, ${data.clientPhone}, 'nouveau',
        ${data.summary}, ${data.internalNote}, ${meritScore}, ${dueDate}
      )
    `;

    const stepsToInsert = data.initialSteps && data.initialSteps.length > 0
      ? data.initialSteps
      : ['Ouverture et cadrage du dossier', 'Collecte des pièces justificatives', 'Analyse et instruction', 'Finalisation et clôture'];

    for (let i = 0; i < stepsToInsert.length; i++) {
      await sql`
        INSERT INTO dossier_steps (id, dossier_id, position, title, description, status)
        VALUES (${crypto.randomUUID()}, ${id}, ${i + 1}, ${stepsToInsert[i]}, '', ${i === 0 ? 'en_cours' : 'en_attente'})
      `;
    }

    if (data.initialDocuments && data.initialDocuments.length > 0) {
      for (const label of data.initialDocuments) {
        await sql`
          INSERT INTO dossier_documents (id, dossier_id, label, description, status)
          VALUES (${crypto.randomUUID()}, ${id}, ${label}, '', 'a_fournir')
        `;
      }
    }

    await sql`
      INSERT INTO dossier_messages (id, dossier_id, author_role, author_name, body)
      VALUES (
        ${crypto.randomUUID()}, ${id}, 'systeme', 'ClairDossier',
        ${`Dossier ouvert sous la référence ${trackingCode}. Votre espace de suivi en temps réel est actif.`}
      )
    `;

    broadcastDossierChange(trackingCode, req.advisor!.sub, 'dossier_created');
    const detail = await loadAdvisorDossier(req.advisor!.sub, id);
    res.status(201).json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de créer le dossier.');
  }
});

// Advisor get dossier detail
app.get('/api/dossiers/:id', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const dossierId = req.params.id;
  if (!isValidUuid(dossierId)) {
    res.status(400).json({ error: 'Identifiant de dossier invalide.' });
    return;
  }
  try {
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    if (!detail) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    res.json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de charger le détail du dossier.');
  }
});

// Advisor update dossier
app.patch('/api/dossiers/:id', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const dossierId = req.params.id;
  if (!isValidUuid(dossierId)) {
    res.status(400).json({ error: 'Identifiant de dossier invalide.' });
    return;
  }
  const parsed = updateDossierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de mise à jour invalides.' });
    return;
  }
  try {
    const sql = getSql();
    const existingRows = await sql`
      SELECT * FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1
    `;
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const current = existingRows[0] as Record<string, unknown>;
    const d = parsed.data;
    const dueDate = d.dueDate === undefined ? toIsoDate(current.due_date) : d.dueDate;
    const currentScore = current.merit_score === null || current.merit_score === undefined ? null : Number(current.merit_score);
    const meritScore = d.meritScore === undefined ? currentScore : d.meritScore;

    await sql`
      UPDATE dossiers
      SET
        title = ${d.title ?? String(current.title)},
        category = ${d.category ?? String(current.category)},
        client_name = ${d.clientName ?? String(current.client_name)},
        client_email = ${d.clientEmail ?? String(current.client_email ?? '')},
        client_phone = ${d.clientPhone ?? String(current.client_phone ?? '')},
        status = ${d.status ?? String(current.status)},
        summary = ${d.summary ?? String(current.summary ?? '')},
        internal_note = ${d.internalNote ?? String(current.internal_note ?? '')},
        merit_score = ${meritScore},
        due_date = ${dueDate},
        updated_at = NOW()
      WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub}
    `;

    broadcastDossierChange(String(current.tracking_code), req.advisor!.sub, 'dossier_updated');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de mettre à jour le dossier.');
  }
});

// Advisor delete dossier
app.delete('/api/dossiers/:id', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const dossierId = req.params.id;
  if (!isValidUuid(dossierId)) {
    res.status(400).json({ error: 'Identifiant de dossier invalide.' });
    return;
  }
  try {
    const sql = getSql();
    const deleted = await sql`
      DELETE FROM dossiers
      WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub}
      RETURNING tracking_code
    `;
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const trackingCode = String((deleted[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(trackingCode, req.advisor!.sub, 'dossier_deleted');
    res.json({ ok: true });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de supprimer le dossier.');
  }
});

// Advisor add step
app.post('/api/dossiers/:id/steps', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const dossierId = req.params.id;
  if (!isValidUuid(dossierId)) {
    res.status(400).json({ error: 'Identifiant de dossier invalide.' });
    return;
  }
  const parsed = createStepSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Titre d’étape invalide.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const maxPosRows = await sql`SELECT COALESCE(MAX(position), 0)::int AS max_pos FROM dossier_steps WHERE dossier_id = ${dossierId}`;
    const nextPos = Number((maxPosRows[0] as Record<string, unknown>).max_pos ?? 0) + 1;
    const completedAt = parsed.data.status === 'terminee' ? new Date().toISOString() : null;

    await sql`
      INSERT INTO dossier_steps (id, dossier_id, position, title, description, status, completed_at)
      VALUES (${crypto.randomUUID()}, ${dossierId}, ${nextPos}, ${parsed.data.title}, ${parsed.data.description}, ${parsed.data.status}, ${completedAt})
    `;
    await touchDossier(dossierId);

    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'step_created');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.status(201).json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible d’ajouter l’étape.');
  }
});

// Advisor update step
app.patch('/api/dossiers/:id/steps/:stepId', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const { id: dossierId, stepId } = req.params;
  if (!isValidUuid(dossierId) || !isValidUuid(stepId)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const parsed = updateStepSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données d’étape invalides.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const existingRows = await sql`SELECT * FROM dossier_steps WHERE id = ${stepId} AND dossier_id = ${dossierId} LIMIT 1`;
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Étape introuvable.' });
      return;
    }
    const current = existingRows[0] as Record<string, unknown>;
    const nextStatus = parsed.data.status ?? String(current.status);
    const completedAt = nextStatus === 'terminee'
      ? (current.completed_at ? toIsoTimestamp(current.completed_at) : new Date().toISOString())
      : null;

    await sql`
      UPDATE dossier_steps
      SET
        title = ${parsed.data.title ?? String(current.title)},
        description = ${parsed.data.description ?? String(current.description ?? '')},
        status = ${nextStatus},
        completed_at = ${completedAt}
      WHERE id = ${stepId} AND dossier_id = ${dossierId}
    `;
    await touchDossier(dossierId);

    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'step_updated');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de mettre à jour l’étape.');
  }
});

// Advisor delete step
app.delete('/api/dossiers/:id/steps/:stepId', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const { id: dossierId, stepId } = req.params;
  if (!isValidUuid(dossierId) || !isValidUuid(stepId)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    await sql`DELETE FROM dossier_steps WHERE id = ${stepId} AND dossier_id = ${dossierId}`;
    await touchDossier(dossierId);
    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'step_deleted');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de supprimer l’étape.');
  }
});

// Advisor add document requirement
app.post('/api/dossiers/:id/documents', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const dossierId = req.params.id;
  if (!isValidUuid(dossierId)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const parsed = createDocumentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Libellé de pièce invalide.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    await sql`
      INSERT INTO dossier_documents (id, dossier_id, label, description, status)
      VALUES (${crypto.randomUUID()}, ${dossierId}, ${parsed.data.label}, ${parsed.data.description}, 'a_fournir')
    `;
    await touchDossier(dossierId);
    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'doc_created');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.status(201).json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible d’ajouter la pièce justificative.');
  }
});

// Advisor update document
app.patch('/api/dossiers/:id/documents/:docId', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const { id: dossierId, docId } = req.params;
  if (!isValidUuid(dossierId) || !isValidUuid(docId)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const parsed = updateDocumentAdvisorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const existingRows = await sql`SELECT * FROM dossier_documents WHERE id = ${docId} AND dossier_id = ${dossierId} LIMIT 1`;
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Pièce introuvable.' });
      return;
    }
    const current = existingRows[0] as Record<string, unknown>;
    const rawUrl = parsed.data.referenceUrl !== undefined ? parsed.data.referenceUrl : String(current.reference_url ?? '');
    const safeUrl = sanitizeHttpUrl(rawUrl);

    await sql`
      UPDATE dossier_documents
      SET
        label = ${parsed.data.label ?? String(current.label)},
        description = ${parsed.data.description ?? String(current.description ?? '')},
        status = ${parsed.data.status ?? String(current.status)},
        reference_url = ${safeUrl},
        updated_at = NOW()
      WHERE id = ${docId} AND dossier_id = ${dossierId}
    `;
    await touchDossier(dossierId);
    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'doc_updated');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de mettre à jour la pièce.');
  }
});

// Advisor delete document
app.delete('/api/dossiers/:id/documents/:docId', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const { id: dossierId, docId } = req.params;
  if (!isValidUuid(dossierId) || !isValidUuid(docId)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    await sql`DELETE FROM dossier_documents WHERE id = ${docId} AND dossier_id = ${dossierId}`;
    await touchDossier(dossierId);
    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'doc_deleted');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de supprimer la pièce.');
  }
});

// Advisor post message
app.post('/api/dossiers/:id/messages', requireDbReady, requireAdvisor, async (req: AuthenticatedRequest, res: Response) => {
  const dossierId = req.params.id;
  if (!isValidUuid(dossierId)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Le message ne peut pas être vide.' });
    return;
  }
  try {
    const sql = getSql();
    const owner = await sql`SELECT tracking_code FROM dossiers WHERE id = ${dossierId} AND advisor_id = ${req.advisor!.sub} LIMIT 1`;
    if (owner.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    await sql`
      INSERT INTO dossier_messages (id, dossier_id, author_role, author_name, body)
      VALUES (${crypto.randomUUID()}, ${dossierId}, 'conseiller', ${req.advisor!.name}, ${parsed.data.body})
    `;
    await touchDossier(dossierId);
    const code = String((owner[0] as Record<string, unknown>).tracking_code);
    broadcastDossierChange(code, req.advisor!.sub, 'message_created');
    const detail = await loadAdvisorDossier(req.advisor!.sub, dossierId);
    res.status(201).json({ dossier: detail });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible d’envoyer le message.');
  }
});

// PUBLIC CLIENT TRACKING ROUTES (strictly scoped by secret tracking code, no internal_note or PII leak)
app.get('/api/public/dossiers/:code/stream', lookupRateLimit, (req: Request, res: Response) => {
  const code = normalizeTrackingCode(req.params.code);
  if (!/^CLD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    res.status(400).json({ error: 'Code de suivi invalide.' });
    return;
  }
  subscribeClientStream(code, res);
});

app.get('/api/public/dossiers/:code', lookupRateLimit, requireDbReady, async (req: Request, res: Response) => {
  const code = normalizeTrackingCode(req.params.code);
  if (!/^CLD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    res.status(400).json({ error: 'Format de code invalide (exemple : CLD-7K4M-9X2P).' });
    return;
  }
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT
        d.id, d.tracking_code, d.title, d.category, d.client_name,
        d.status, d.summary, d.due_date, d.created_at, d.updated_at,
        a.name AS advisor_name, a.organization AS advisor_organization
      FROM dossiers d
      JOIN advisors a ON a.id = d.advisor_id
      WHERE d.tracking_code = ${code}
      LIMIT 1
    `;
    if (rows.length === 0) {
      res.status(404).json({ error: 'Aucun dossier ne correspond à ce code de suivi.' });
      return;
    }
    const d = rows[0] as Record<string, unknown>;
    const dossierId = String(d.id);

    const [stepsRows, docsRows, msgRows] = await Promise.all([
      sql`SELECT * FROM dossier_steps WHERE dossier_id = ${dossierId} ORDER BY position ASC, created_at ASC`,
      sql`SELECT * FROM dossier_documents WHERE dossier_id = ${dossierId} ORDER BY updated_at DESC`,
      sql`SELECT * FROM dossier_messages WHERE dossier_id = ${dossierId} ORDER BY created_at ASC`,
    ]);

    const steps = stepsRows.map((r) => mapStep(r as Record<string, unknown>));
    const documents = docsRows.map((r) => mapDocument(r as Record<string, unknown>));
    const messages = msgRows.map((r) => mapMessage(r as Record<string, unknown>));
    const completedSteps = steps.filter((s) => s.status === 'terminee').length;

    res.json({
      dossier: {
        trackingCode: String(d.tracking_code),
        title: String(d.title),
        category: String(d.category),
        clientName: String(d.client_name),
        status: String(d.status),
        summary: String(d.summary ?? ''),
        dueDate: toIsoDate(d.due_date),
        advisorName: String(d.advisor_name),
        advisorOrganization: String(d.advisor_organization ?? ''),
        progressPercent: computeProgress(steps.length, completedSteps),
        createdAt: toIsoTimestamp(d.created_at),
        updatedAt: toIsoTimestamp(d.updated_at),
        steps,
        documents,
        messages,
      },
    });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de consulter le dossier.');
  }
});

app.post('/api/public/dossiers/:code/messages', lookupRateLimit, requireDbReady, async (req: Request, res: Response) => {
  const code = normalizeTrackingCode(req.params.code);
  if (!/^CLD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    res.status(400).json({ error: 'Code de suivi invalide.' });
    return;
  }
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez saisir un message.' });
    return;
  }
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, advisor_id, client_name FROM dossiers WHERE tracking_code = ${code} LIMIT 1
    `;
    if (rows.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const d = rows[0] as Record<string, unknown>;
    const dossierId = String(d.id);
    const authorName = parsed.data.authorName || String(d.client_name);

    await sql`
      INSERT INTO dossier_messages (id, dossier_id, author_role, author_name, body)
      VALUES (${crypto.randomUUID()}, ${dossierId}, 'client', ${authorName}, ${parsed.data.body})
    `;
    await touchDossier(dossierId);
    broadcastDossierChange(code, String(d.advisor_id), 'client_message');
    res.status(201).json({ ok: true });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible d’envoyer votre message.');
  }
});

app.patch('/api/public/dossiers/:code/documents/:docId', lookupRateLimit, requireDbReady, async (req: Request, res: Response) => {
  const code = normalizeTrackingCode(req.params.code);
  const docId = req.params.docId;
  if (!/^CLD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) || !isValidUuid(docId)) {
    res.status(400).json({ error: 'Paramètres invalides.' });
    return;
  }
  const parsed = updateDocumentClientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides.' });
    return;
  }
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, advisor_id, client_name FROM dossiers WHERE tracking_code = ${code} LIMIT 1
    `;
    if (rows.length === 0) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const d = rows[0] as Record<string, unknown>;
    const dossierId = String(d.id);
    const safeUrl = sanitizeHttpUrl(parsed.data.referenceUrl);

    const updated = await sql`
      UPDATE dossier_documents
      SET
        status = ${parsed.data.status},
        reference_url = ${safeUrl},
        client_note = ${parsed.data.clientNote},
        updated_at = NOW()
      WHERE id = ${docId} AND dossier_id = ${dossierId} AND status != 'valide'
      RETURNING label
    `;
    if (updated.length === 0) {
      res.status(404).json({ error: 'Pièce introuvable ou déjà validée.' });
      return;
    }
    const label = String((updated[0] as Record<string, unknown>).label);
    if (parsed.data.status === 'transmis') {
      await sql`
        INSERT INTO dossier_messages (id, dossier_id, author_role, author_name, body)
        VALUES (${crypto.randomUUID()}, ${dossierId}, 'systeme', 'ClairDossier', ${`${String(d.client_name)} a signalé la transmission de la pièce « ${label} ».`})
      `;
    }
    await touchDossier(dossierId);
    broadcastDossierChange(code, String(d.advisor_id), 'client_document_updated');
    res.json({ ok: true });
  } catch (err) {
    sendUnexpectedError(res, err, 'Impossible de mettre à jour la pièce.');
  }
});

// Unknown API routes return JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint introuvable.' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClairDossier server running on http://localhost:${PORT}`);
    if (!isDatabaseConfigured()) {
      console.warn('Notice: DATABASE_URL is not configured yet. Add your Neon connection string in Secrets.');
    }
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
