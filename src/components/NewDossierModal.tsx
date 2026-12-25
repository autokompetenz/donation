import { useState, type FormEvent } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { createDossier } from '../api';
import { DOSSIER_CATEGORIES, type DossierDetail } from '../types';

interface NewDossierModalProps {
  onClose: () => void;
  onCreated: (dossier: DossierDetail) => void;
}

const DEFAULT_EVALUATION_STEPS = [
  'Réception de la candidature',
  'Vérification d’éligibilité',
  'Étude des pièces justificatives',
  'Évaluation du mérite par le comité',
  'Décision finale et annonce',
];

const DEFAULT_STEPS_BY_CATEGORY: Record<string, string[]> = {
  'Projet social & solidaire': DEFAULT_EVALUATION_STEPS,
  'Éducation & Formation': DEFAULT_EVALUATION_STEPS,
  'Santé & Bien-être': DEFAULT_EVALUATION_STEPS,
  'Entrepreneuriat à impact': DEFAULT_EVALUATION_STEPS,
  'Transition écologique': DEFAULT_EVALUATION_STEPS,
  'Culture & Patrimoine': DEFAULT_EVALUATION_STEPS,
  'Autre initiative': DEFAULT_EVALUATION_STEPS,
};

export function NewDossierModal({ onClose, onCreated }: NewDossierModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(DOSSIER_CATEGORIES[0]);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [summary, setSummary] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [meritScore, setMeritScore] = useState('');
  const [steps, setSteps] = useState<string[]>(DEFAULT_EVALUATION_STEPS);
  const [documents, setDocuments] = useState<string[]>([
    'Présentation complète du projet',
    'Budget prévisionnel détaillé',
  ]);
  const [newStep, setNewStep] = useState('');
  const [newDoc, setNewDoc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    const template = DEFAULT_STEPS_BY_CATEGORY[nextCategory];
    if (template) {
      setSteps(template);
    }
  };

  const addStepItem = () => {
    const trimmed = newStep.trim();
    if (!trimmed || steps.length >= 20) return;
    setSteps((prev) => [...prev, trimmed]);
    setNewStep('');
  };

  const addDocItem = () => {
    const trimmed = newDoc.trim();
    if (!trimmed || documents.length >= 20) return;
    setDocuments((prev) => [...prev, trimmed]);
    setNewDoc('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const parsedScore = meritScore.trim() === '' ? null : Number(meritScore);
      const created = await createDossier({
        title: title.trim(),
        category,
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        summary: summary.trim(),
        internalNote: internalNote.trim(),
        meritScore: parsedScore !== null && Number.isFinite(parsedScore) ? Math.min(100, Math.max(0, Math.round(parsedScore))) : null,
        dueDate: dueDate || null,
        initialSteps: steps,
        initialDocuments: documents,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer le dossier.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-dossier-title"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xl animate-fade-in"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="new-dossier-title" className="font-display text-lg font-semibold text-slate-900">
            Nouveau dossier client
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="nd-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Intitulé du dossier *
              </label>
              <input
                id="nd-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Création SAS Atelier Lumière"
                className="w-full text-sm px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="nd-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Catégorie
              </label>
              <select
                id="nd-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full text-sm px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              >
                {DOSSIER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="nd-due" className="block text-xs font-medium text-slate-700 mb-1.5">
                Échéance prévisionnelle
              </label>
              <input
                id="nd-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-sm px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="nd-client-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nom du client *
              </label>
              <input
                id="nd-client-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex. Camille Laurent"
                className="w-full text-sm px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="nd-client-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                E-mail client (privé)
              </label>
              <input
                id="nd-client-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@exemple.fr"
                className="w-full text-sm px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="nd-client-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                Téléphone client (privé)
              </label>
              <input
                id="nd-client-phone"
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+33 6 12 34 56 78"
                className="w-full text-sm px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="nd-score" className="block text-xs font-medium text-slate-700 mb-1.5">
                Note de mérite interne (/100)
              </label>
              <input
                id="nd-score"
                type="number"
                min={0}
                max={100}
                value={meritScore}
                onChange={(e) => setMeritScore(e.target.value)}
                placeholder="Ex. 84 (optionnel)"
                className="w-full text-sm px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="nd-summary" className="block text-xs font-medium text-slate-700 mb-1.5">
                Résumé visible par le candidat
              </label>
              <textarea
                id="nd-summary"
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Courte phrase de contexte affichée en haut de la page de suivi."
                className="w-full text-sm px-3.5 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="nd-internal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Note interne (masquée au client)
              </label>
              <textarea
                id="nd-internal"
                rows={2}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Rappel confidentiel pour votre suivi interne…"
                className="w-full text-sm px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] resize-none"
              />
            </div>
          </div>

          {/* Initial steps */}
          <div className="border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold text-slate-900 mb-2.5">Étapes initiales</p>
            <ul className="space-y-1.5 mb-2.5">
              {steps.map((s, idx) => (
                <li key={`${s}-${idx}`} className="flex items-center justify-between gap-2 text-sm text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">{idx + 1}.</span>
                    <span className="truncate">{s}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer"
                    aria-label="Supprimer l'étape"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                type="text"
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStepItem();
                  }
                }}
                placeholder="Ajouter une étape…"
                className="flex-1 text-sm px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
              <button
                type="button"
                onClick={addStepItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Ajouter
              </button>
            </div>
          </div>

          {/* Initial docs */}
          <div className="border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold text-slate-900 mb-2.5">Pièces attendues</p>
            <ul className="space-y-1.5 mb-2.5">
              {documents.map((d, idx) => (
                <li key={`${d}-${idx}`} className="flex items-center justify-between gap-2 text-sm text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg">
                  <span className="truncate">{d}</span>
                  <button
                    type="button"
                    onClick={() => setDocuments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer"
                    aria-label="Supprimer la pièce"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                type="text"
                value={newDoc}
                onChange={(e) => setNewDoc(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDocItem();
                  }
                }}
                placeholder="Ex. Justificatif de domicile…"
                className="flex-1 text-sm px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
              <button
                type="button"
                onClick={addDocItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Ajouter
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim() || !clientName.trim()}
              className="px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Création…' : 'Créer le dossier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
