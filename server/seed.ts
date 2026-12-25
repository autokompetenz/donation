import crypto from 'node:crypto';
import { getSql, generateTrackingCode } from './db.ts';

interface SeedDossierDef {
  title: string;
  category: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  status: 'nouveau' | 'en_cours' | 'action_requise' | 'en_verification' | 'termine';
  summary: string;
  internalNote: string;
  dueDateOffsetDays: number;
  steps: Array<{
    title: string;
    description: string;
    status: 'en_attente' | 'en_cours' | 'action_requise' | 'terminee';
  }>;
  documents: Array<{
    label: string;
    description: string;
    status: 'a_fournir' | 'transmis' | 'valide' | 'a_corriger';
  }>;
  messages: Array<{
    role: 'conseiller' | 'client';
    name: string;
    body: string;
  }>;
}

const SAMPLE_DOSSIERS: SeedDossierDef[] = [
  {
    title: 'Création SAS Atelier Lumière',
    category: 'Création d’entreprise',
    clientName: 'Camille Laurent',
    clientEmail: 'camille.laurent@atelier-lumiere.fr',
    clientPhone: '+33 6 42 18 75 09',
    status: 'action_requise',
    summary: 'Rédaction des statuts finalisée. Nous attendons l’attestation de dépôt de capital pour déposer le dossier au guichet unique.',
    internalNote: 'Priorité haute — lancement prévu début du mois prochain.',
    dueDateOffsetDays: 10,
    steps: [
      { title: 'Cadrage juridique & forme sociale', description: 'Validation du choix SAS et répartition du capital.', status: 'terminee' },
      { title: 'Rédaction du projet de statuts', description: 'Statuts vérifiés et signés par les associés.', status: 'terminee' },
      { title: 'Dépôt du capital social', description: 'Transmission du certificat bancaire de blocage des fonds.', status: 'action_requise' },
      { title: 'Publication de l’annonce légale', description: 'Parution dans un journal habilité du département.', status: 'en_attente' },
      { title: 'Immatriculation & extrait Kbis', description: 'Dépôt au guichet unique et réception du Kbis.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Justificatif de domiciliation', description: 'Bail commercial ou attestation d’hébergement.', status: 'transmis' },
      { label: 'Attestation de dépôt de capital', description: 'Document émis par la banque après virement.', status: 'a_fournir' },
      { label: 'Projet de statuts signé', description: 'Version validée par les associés.', status: 'valide' },
    ],
    messages: [
      { role: 'conseiller', name: 'Conseiller', body: 'Bonjour Camille, les statuts définitifs sont validés. Dès réception de votre attestation bancaire, nous publions l’annonce légale sous 24h.' },
      { role: 'client', name: 'Camille Laurent', body: 'Merci ! Le virement a été exécuté hier matin, la banque m’annonce l’attestation pour demain.' },
    ],
  },
  {
    title: 'Acquisition appartement rue de Turenne',
    category: 'Immobilier & Notariat',
    clientName: 'Thomas & Inès Moreau',
    clientEmail: 't.moreau@exemple.fr',
    clientPhone: '+33 6 19 88 23 41',
    status: 'en_cours',
    summary: 'Compromis signé. L’offre de prêt est en cours d’instruction auprès de la banque partenaire.',
    internalNote: 'Rendez-vous de signature définitive pré-réservé le 18 du mois.',
    dueDateOffsetDays: 24,
    steps: [
      { title: 'Signature du compromis de vente', description: 'Dossier complet transmis à l’étude notariale.', status: 'terminee' },
      { title: 'Instruction du financement bancaire', description: 'Étude des garanties et édition de l’offre de prêt.', status: 'en_cours' },
      { title: 'Purge du droit de préemption', description: 'Attente du retour de la mairie.', status: 'en_cours' },
      { title: 'Signature de l’acte authentique', description: 'Remise des clés et déblocage des fonds.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Compromis signé', description: 'Version contresignée par toutes les parties.', status: 'valide' },
      { label: 'Accord de prêt définitif', description: 'Offre signée après délai de réflexion légal.', status: 'a_fournir' },
      { label: 'Attestation d’assurance habitation', description: 'Effective au jour de la signature.', status: 'a_fournir' },
    ],
    messages: [
      { role: 'conseiller', name: 'Conseiller', body: 'Le dossier d’urbanisme est complet côté mairie. Nous suivons l’émission de l’offre de prêt cette semaine.' },
    ],
  },
  {
    title: 'Refonte site vitrine & identité digitale',
    category: 'Projet digital & Agence',
    clientName: 'Studio Verveine',
    clientEmail: 'bonjour@studio-verveine.fr',
    clientPhone: '+33 7 63 04 51 82',
    status: 'en_verification',
    summary: 'Maquettes et développement finalisés. Le site est actuellement en recette client avant mise en ligne.',
    internalNote: 'Vérifier les redirections SEO avant la bascule finale.',
    dueDateOffsetDays: 14,
    steps: [
      { title: 'Atelier de cadrage & cahier des charges', description: 'Arborescence et objectifs validés.', status: 'terminee' },
      { title: 'Conception des maquettes', description: 'Design desktop et mobile approuvé.', status: 'terminee' },
      { title: 'Développement & intégration', description: 'Pages dynamiques et formulaires intégrés.', status: 'terminee' },
      { title: 'Recette client', description: 'Relecture finale sur environnement de préproduction.', status: 'en_cours' },
      { title: 'Mise en ligne', description: 'Déploiement et suivi post-lancement.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Charte graphique & logos', description: 'Fichiers vectoriels HD.', status: 'valide' },
      { label: 'Textes validés des pages', description: 'Contenus finaux en français.', status: 'valide' },
    ],
    messages: [
      { role: 'conseiller', name: 'Conseiller', body: 'La version de préproduction est prête pour votre relecture finale.' },
    ],
  },
  {
    title: 'Clôture comptable exercice 2026',
    category: 'Comptabilité & Fiscalité',
    clientName: 'Cabinet Horizon Conseil',
    clientEmail: 'finance@horizon-conseil.fr',
    clientPhone: '+33 1 84 12 30 00',
    status: 'termine',
    summary: 'La liasse fiscale a été télétransmise et acceptée. L’ensemble des documents définitifs est disponible.',
    internalNote: 'Client satisfait — prévoir point annuel Q1.',
    dueDateOffsetDays: -3,
    steps: [
      { title: 'Récupération des relevés et factures', description: 'Rapprochement bancaire annuel bouclé.', status: 'terminee' },
      { title: 'Révision comptable', description: 'Écritures d’inventaire et provisions validées.', status: 'terminee' },
      { title: 'Validation du projet de bilan', description: 'Accord signé par la direction.', status: 'terminee' },
      { title: 'Télétransmission fiscale', description: 'Accusé de réception DGFiP archivé.', status: 'terminee' },
    ],
    documents: [
      { label: 'Bilan et compte de résultat signés', description: 'Liasse définitive 2026.', status: 'valide' },
      { label: 'Accusé de réception fiscal', description: 'Confirmation officielle de dépôt.', status: 'valide' },
    ],
    messages: [
      { role: 'conseiller', name: 'Conseiller', body: 'Votre liasse fiscale a été acceptée. Merci pour votre collaboration tout au long de l’exercice.' },
    ],
  },
];

export async function seedSampleDossiers(advisorId: string, advisorName: string): Promise<string[]> {
  const sql = getSql();
  const createdCodes: string[] = [];

  for (const item of SAMPLE_DOSSIERS) {
    const dossierId = crypto.randomUUID();
    const trackingCode = generateTrackingCode();
    const due = new Date();
    due.setDate(due.getDate() + item.dueDateOffsetDays);
    const dueDateStr = due.toISOString().slice(0, 10);

    await sql`
      INSERT INTO dossiers (
        id, advisor_id, tracking_code, title, category, client_name,
        client_email, client_phone, status, summary, internal_note, due_date
      ) VALUES (
        ${dossierId}, ${advisorId}, ${trackingCode}, ${item.title}, ${item.category},
        ${item.clientName}, ${item.clientEmail}, ${item.clientPhone}, ${item.status},
        ${item.summary}, ${item.internalNote}, ${dueDateStr}
      )
    `;

    for (let i = 0; i < item.steps.length; i++) {
      const step = item.steps[i];
      const completedAt = step.status === 'terminee' ? new Date().toISOString() : null;
      await sql`
        INSERT INTO dossier_steps (id, dossier_id, position, title, description, status, completed_at)
        VALUES (${crypto.randomUUID()}, ${dossierId}, ${i + 1}, ${step.title}, ${step.description}, ${step.status}, ${completedAt})
      `;
    }

    for (const doc of item.documents) {
      await sql`
        INSERT INTO dossier_documents (id, dossier_id, label, description, status)
        VALUES (${crypto.randomUUID()}, ${dossierId}, ${doc.label}, ${doc.description}, ${doc.status})
      `;
    }

    for (const msg of item.messages) {
      const authorName = msg.role === 'conseiller' ? advisorName : msg.name;
      await sql`
        INSERT INTO dossier_messages (id, dossier_id, author_role, author_name, body)
        VALUES (${crypto.randomUUID()}, ${dossierId}, ${msg.role}, ${authorName}, ${msg.body})
      `;
    }

    createdCodes.push(trackingCode);
  }

  return createdCodes;
}
