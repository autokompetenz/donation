export type DossierStatus =
  | 'nouveau'
  | 'en_cours'
  | 'action_requise'
  | 'en_verification'
  | 'termine';

export type StepStatus =
  | 'en_attente'
  | 'en_cours'
  | 'action_requise'
  | 'terminee';

export type DocumentStatus =
  | 'a_fournir'
  | 'transmis'
  | 'valide'
  | 'a_corriger';

export type MessageAuthorRole = 'conseiller' | 'client' | 'systeme';

export interface AdvisorUser {
  id: string;
  name: string;
  organization: string;
  email: string;
  createdAt: string;
}

export interface DossierStep {
  id: string;
  dossierId: string;
  position: number;
  title: string;
  description: string;
  status: StepStatus;
  completedAt: string | null;
  createdAt: string;
}

export interface DossierDocument {
  id: string;
  dossierId: string;
  label: string;
  description: string;
  status: DocumentStatus;
  referenceUrl: string;
  clientNote: string;
  updatedAt: string;
}

export interface DossierMessage {
  id: string;
  dossierId: string;
  authorRole: MessageAuthorRole;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface DossierSummary {
  id: string;
  trackingCode: string;
  title: string;
  category: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  status: DossierStatus;
  summary: string;
  internalNote: string;
  meritScore: number | null;
  dueDate: string | null;
  progressPercent: number;
  totalSteps: number;
  completedSteps: number;
  pendingDocs: number;
  createdAt: string;
  updatedAt: string;
}

export interface DossierDetail extends DossierSummary {
  steps: DossierStep[];
  documents: DossierDocument[];
  messages: DossierMessage[];
}

export interface PublicDossierView {
  trackingCode: string;
  title: string;
  category: string;
  clientName: string;
  status: DossierStatus;
  summary: string;
  dueDate: string | null;
  advisorName: string;
  advisorOrganization: string;
  progressPercent: number;
  createdAt: string;
  updatedAt: string;
  steps: DossierStep[];
  documents: DossierDocument[];
  messages: DossierMessage[];
}

export interface HealthStatus {
  databaseConfigured: boolean;
  databaseReady: boolean;
  error?: string;
}

export const DOSSIER_STATUS_LABELS: Record<DossierStatus, string> = {
  nouveau: 'Ouvert',
  en_cours: 'En cours',
  action_requise: 'Action requise',
  en_verification: 'En vérification',
  termine: 'Clôturé',
};

export const STEP_STATUS_LABELS: Record<StepStatus, string> = {
  en_attente: 'À venir',
  en_cours: 'En cours',
  action_requise: 'Action client',
  terminee: 'Terminée',
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  a_fournir: 'À fournir',
  transmis: 'Transmis',
  valide: 'Validé',
  a_corriger: 'À corriger',
};

export const GRANT_AMOUNT_LABEL = '980 000 €';

export const DOSSIER_CATEGORIES = [
  'Projet social & solidaire',
  'Éducation & Formation',
  'Santé & Bien-être',
  'Entrepreneuriat à impact',
  'Transition écologique',
  'Culture & Patrimoine',
  'Autre initiative',
] as const;
