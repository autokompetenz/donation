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
  meritScore: number | null;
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
    title: 'École numérique mobile pour zones rurales',
    category: 'Éducation & Formation',
    clientName: 'Association Horizon Savoir',
    clientEmail: 'contact@horizon-savoir.org',
    clientPhone: '+33 6 42 18 75 09',
    status: 'en_verification',
    summary: 'Votre candidature est complète et en cours d’examen final par le comité d’évaluation.',
    internalNote: 'Très fort impact mesurable sur 600 élèves. Budget détaillé et cohérent.',
    meritScore: 88,
    dueDateOffsetDays: 14,
    steps: [
      { title: 'Réception de la candidature', description: 'Dossier enregistré sous référence unique.', status: 'terminee' },
      { title: 'Vérification d’éligibilité', description: 'Critères d’intérêt général confirmés.', status: 'terminee' },
      { title: 'Étude des pièces justificatives', description: 'Budget prévisionnel et statuts vérifiés.', status: 'terminee' },
      { title: 'Évaluation du mérite par le comité', description: 'Notation selon impact, faisabilité et pérennité.', status: 'en_cours' },
      { title: 'Décision finale et annonce', description: 'Publication de l’attribution de la dotation de 980 000 €.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Présentation complète du projet', description: 'Objectifs, bénéficiaires et calendrier.', status: 'valide' },
      { label: 'Budget prévisionnel détaillé', description: 'Répartition transparente de l’utilisation du don.', status: 'valide' },
      { label: 'Justificatifs légaux de la structure', description: 'Statuts et récépissé d’enregistrement.', status: 'valide' },
    ],
    messages: [
      { role: 'conseiller', name: 'Comité', body: 'Merci pour la précision de votre budget prévisionnel. Votre dossier passe en phase d’évaluation finale.' },
      { role: 'client', name: 'Association Horizon Savoir', body: 'Merci pour ce retour rapide. Nous restons disponibles pour tout complément d’information.' },
    ],
  },
  {
    title: 'Centre communautaire de santé préventive',
    category: 'Santé & Bien-être',
    clientName: 'Collectif Santé Pour Tous',
    clientEmail: 'direction@santepourtous.org',
    clientPhone: '+33 6 19 88 23 41',
    status: 'action_requise',
    summary: 'Votre projet retient notre attention. Merci de transmettre le plan de financement actualisé pour poursuivre l’évaluation.',
    internalNote: 'Projet très solide, vérifier la capacité de maintenance annuelle après l’installation.',
    meritScore: 81,
    dueDateOffsetDays: 10,
    steps: [
      { title: 'Réception de la candidature', description: 'Dossier enregistré.', status: 'terminee' },
      { title: 'Vérification d’éligibilité', description: 'Conformité validée.', status: 'terminee' },
      { title: 'Étude des pièces justificatives', description: 'En attente d’un document actualisé.', status: 'action_requise' },
      { title: 'Évaluation du mérite par le comité', description: 'Passage en revue prévu après complétude.', status: 'en_attente' },
      { title: 'Décision finale et annonce', description: 'Notification officielle du lauréat.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Note d’impact sanitaire', description: 'Population ciblée et indicateurs clés.', status: 'valide' },
      { label: 'Plan de maintenance sur 3 ans', description: 'Estimation des charges récurrentes.', status: 'a_fournir' },
      { label: 'Devis estimatifs des équipements', description: 'Fournisseurs pressentis.', status: 'transmis' },
    ],
    messages: [
      { role: 'conseiller', name: 'Comité', body: 'Pourriez-vous ajouter le plan de maintenance sur 3 ans afin de finaliser l’étude technique ?' },
    ],
  },
  {
    title: 'Atelier d’insertion et recyclage textile',
    category: 'Transition écologique',
    clientName: 'Coopérative Fil Durable',
    clientEmail: 'bonjour@fildurable.fr',
    clientPhone: '+33 7 63 04 51 82',
    status: 'en_cours',
    summary: 'L’instruction de vos pièces justificatives est en cours par notre équipe.',
    internalNote: 'Bonne synergie emploi + environnement. À comparer lors de la délibération.',
    meritScore: 76,
    dueDateOffsetDays: 18,
    steps: [
      { title: 'Réception de la candidature', description: 'Dossier complet déposé.', status: 'terminee' },
      { title: 'Vérification d’éligibilité', description: 'Critères initiaux remplis.', status: 'terminee' },
      { title: 'Étude des pièces justificatives', description: 'Contrôle des engagements partenaires.', status: 'en_cours' },
      { title: 'Évaluation du mérite par le comité', description: 'Notation comparative à venir.', status: 'en_attente' },
      { title: 'Décision finale et annonce', description: 'Attribution au dossier le plus méritant.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Présentation du modèle d’insertion', description: 'Nombre d’emplois créés et accompagnement.', status: 'valide' },
      { label: 'Lettres de soutien locales', description: 'Partenaires territoriaux engagés.', status: 'transmis' },
    ],
    messages: [
      { role: 'conseiller', name: 'Comité', body: 'Votre dossier est bien en cours d’analyse. Nous vous tiendrons informé dès le passage en commission.' },
    ],
  },
  {
    title: 'Bibliothèque ouverte et ateliers jeunesse',
    category: 'Culture & Patrimoine',
    clientName: 'Fondation Lire Ensemble',
    clientEmail: 'equipe@lire-ensemble.org',
    clientPhone: '+33 1 84 12 30 00',
    status: 'nouveau',
    summary: 'Votre candidature vient d’être enregistrée. La vérification d’éligibilité débutera sous peu.',
    internalNote: 'Première lecture à programmer cette semaine.',
    meritScore: null,
    dueDateOffsetDays: 21,
    steps: [
      { title: 'Réception de la candidature', description: 'Candidature bien reçue.', status: 'terminee' },
      { title: 'Vérification d’éligibilité', description: 'Première analyse administrative.', status: 'en_cours' },
      { title: 'Étude des pièces justificatives', description: 'Vérification du budget et du calendrier.', status: 'en_attente' },
      { title: 'Évaluation du mérite par le comité', description: 'Examen par les membres du jury.', status: 'en_attente' },
      { title: 'Décision finale et annonce', description: 'Notification officielle.', status: 'en_attente' },
    ],
    documents: [
      { label: 'Dossier de candidature', description: 'Description générale de l’initiative.', status: 'transmis' },
      { label: 'Budget prévisionnel', description: 'Détail des postes de dépenses.', status: 'a_fournir' },
    ],
    messages: [
      { role: 'conseiller', name: 'Comité', body: 'Votre candidature est bien enregistrée. Vous pourrez suivre chaque avancée sur cette page.' },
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
        client_email, client_phone, status, summary, internal_note, merit_score, due_date
      ) VALUES (
        ${dossierId}, ${advisorId}, ${trackingCode}, ${item.title}, ${item.category},
        ${item.clientName}, ${item.clientEmail}, ${item.clientPhone}, ${item.status},
        ${item.summary}, ${item.internalNote}, ${item.meritScore}, ${dueDateStr}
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
