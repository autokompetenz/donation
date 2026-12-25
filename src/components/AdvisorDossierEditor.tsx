import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Send,
  Trash2,
  Lock,
} from 'lucide-react';
import {
  addDocument,
  addStep,
  deleteDocument,
  deleteDossier,
  deleteStep,
  sendAdvisorMessage,
  updateDocumentAdvisor,
  updateDossier,
  updateStep,
} from '../api';
import {
  DOCUMENT_STATUS_LABELS,
  DOSSIER_STATUS_LABELS,
  STEP_STATUS_LABELS,
  type DossierDetail,
  type DossierStatus,
  type DocumentStatus,
  type StepStatus,
} from '../types';
import {
  DossierStatusText,
  DocumentStatusText,
  formatFrenchDate,
  formatFrenchDateTime,
} from './StatusText';

interface AdvisorDossierEditorProps {
  dossier: DossierDetail;
  onUpdated: (dossier: DossierDetail) => void;
  onDeleted: () => void;
  onBack: () => void;
  onPreviewClient: (trackingCode: string) => void;
}

export function AdvisorDossierEditor({
  dossier,
  onUpdated,
  onDeleted,
  onBack,
  onPreviewClient,
}: AdvisorDossierEditorProps) {
  const [status, setStatus] = useState<DossierStatus>(dossier.status);
  const [summary, setSummary] = useState(dossier.summary);
  const [internalNote, setInternalNote] = useState(dossier.internalNote);
  const [meritScore, setMeritScore] = useState<string>(dossier.meritScore === null ? '' : String(dossier.meritScore));
  const [dueDate, setDueDate] = useState(dossier.dueDate ?? '');
  const [savingMeta, setSavingMeta] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepDesc, setNewStepDesc] = useState('');
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocDesc, setNewDocDesc] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setStatus(dossier.status);
    setSummary(dossier.summary);
    setInternalNote(dossier.internalNote);
    setMeritScore(dossier.meritScore === null ? '' : String(dossier.meritScore));
    setDueDate(dossier.dueDate ?? '');
  }, [dossier.id, dossier.status, dossier.summary, dossier.internalNote, dossier.meritScore, dossier.dueDate]);

  const shareUrl = `${window.location.origin}/suivi/${dossier.trackingCode}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    setError('');
    try {
      const parsedScore = meritScore.trim() === '' ? null : Number(meritScore);
      const updated = await updateDossier(dossier.id, {
        status,
        summary,
        internalNote,
        meritScore: parsedScore !== null && Number.isFinite(parsedScore) ? Math.min(100, Math.max(0, Math.round(parsedScore))) : null,
        dueDate: dueDate || null,
      });
      onUpdated(updated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleQuickStatus = async (nextStatus: DossierStatus) => {
    setStatus(nextStatus);
    setError('');
    try {
      const updated = await updateDossier(dossier.id, { status: nextStatus });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de modifier le statut.');
    }
  };

  const handleAddStep = async (e: FormEvent) => {
    e.preventDefault();
    if (!newStepTitle.trim()) return;
    setError('');
    try {
      const updated = await addStep(dossier.id, {
        title: newStepTitle.trim(),
        description: newStepDesc.trim(),
        status: 'en_attente',
      });
      setNewStepTitle('');
      setNewStepDesc('');
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’ajouter l’étape.');
    }
  };

  const handleStepStatus = async (stepId: string, nextStatus: StepStatus) => {
    setError('');
    try {
      const updated = await updateStep(dossier.id, stepId, { status: nextStatus });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de mettre à jour l’étape.');
    }
  };

  const handleDeleteStep = async (stepId: string) => {
    setError('');
    try {
      const updated = await deleteStep(dossier.id, stepId);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer l’étape.');
    }
  };

  const handleAddDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDocLabel.trim()) return;
    setError('');
    try {
      const updated = await addDocument(dossier.id, {
        label: newDocLabel.trim(),
        description: newDocDesc.trim(),
      });
      setNewDocLabel('');
      setNewDocDesc('');
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’ajouter la pièce.');
    }
  };

  const handleDocStatus = async (docId: string, nextStatus: DocumentStatus) => {
    setError('');
    try {
      const updated = await updateDocumentAdvisor(dossier.id, docId, { status: nextStatus });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de mettre à jour la pièce.');
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setError('');
    try {
      const updated = await deleteDocument(dossier.id, docId);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer la pièce.');
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) return;
    setSendingMsg(true);
    setError('');
    try {
      const updated = await sendAdvisorMessage(dossier.id, messageBody.trim());
      setMessageBody('');
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’envoyer le message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDeleteDossier = async () => {
    setError('');
    try {
      await deleteDossier(dossier.id);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer le dossier.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top context bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Dossiers
          </button>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <span className="font-mono text-xs font-medium text-slate-700 truncate tabular-nums">
            {dossier.trackingCode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Lien copié
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copier le lien client
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onPreviewClient(dossier.trackingCode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            Voir comme le client
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5" role="alert">
          {error}
        </p>
      )}

      {/* Header card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>{dossier.category}</span>
              <span aria-hidden="true">·</span>
              <DossierStatusText status={dossier.status} />
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Échéance : {formatFrenchDate(dossier.dueDate)}</span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900">
              {dossier.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {dossier.clientName}
              {dossier.clientEmail ? ` · ${dossier.clientEmail}` : ''}
              {dossier.clientPhone ? ` · ${dossier.clientPhone}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <div className="text-right">
              <p className="text-xs text-slate-500">Avancement</p>
              <p className="font-mono text-2xl font-semibold text-[#1E3A5F] tabular-nums">
                {dossier.progressPercent}%
              </p>
            </div>
            <select
              value={status}
              onChange={(e) => handleQuickStatus(e.target.value as DossierStatus)}
              aria-label="Statut du dossier"
              className="text-sm font-medium px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] cursor-pointer"
            >
              {(Object.keys(DOSSIER_STATUS_LABELS) as DossierStatus[]).map((key) => (
                <option key={key} value={key}>{DOSSIER_STATUS_LABELS[key]}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left column: Steps + Summary/Internal notes */}
        <div className="xl:col-span-7 space-y-6">
          {/* Steps management */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Étapes du dossier
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {dossier.completedSteps} / {dossier.totalSteps} terminées
              </span>
            </div>

            <ul className="divide-y divide-slate-100 mt-2">
              {dossier.steps.map((step, idx) => (
                <li key={step.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono text-xs text-slate-400 pt-1 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${step.status === 'terminee' ? 'text-slate-500 line-through' : 'text-slate-900'}`}>
                        {step.title}
                      </p>
                      {step.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{step.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                    <select
                      value={step.status}
                      onChange={(e) => handleStepStatus(step.id, e.target.value as StepStatus)}
                      aria-label={`Statut de l'étape ${step.title}`}
                      className="text-xs font-medium px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 cursor-pointer"
                    >
                      {(Object.keys(STEP_STATUS_LABELS) as StepStatus[]).map((k) => (
                        <option key={k} value={k}>{STEP_STATUS_LABELS[k]}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteStep(step.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                      aria-label="Supprimer cette étape"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddStep} className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newStepTitle}
                  onChange={(e) => setNewStepTitle(e.target.value)}
                  placeholder="Titre de la nouvelle étape…"
                  className="text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
                <input
                  type="text"
                  value={newStepDesc}
                  onChange={(e) => setNewStepDesc(e.target.value)}
                  placeholder="Précision visible client (optionnel)"
                  className="text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>
              <button
                type="submit"
                disabled={!newStepTitle.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Ajouter une étape
              </button>
            </form>
          </section>

          {/* Summary & Private Internal Note */}
          <form onSubmit={handleSaveMeta} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
              Informations & notes
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ed-due" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Échéance prévisionnelle
                </label>
                <input
                  id="ed-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label htmlFor="ed-score" className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  Évaluation mérite interne (/100)
                </label>
                <input
                  id="ed-score"
                  type="number"
                  min={0}
                  max={100}
                  value={meritScore}
                  onChange={(e) => setMeritScore(e.target.value)}
                  placeholder="Non évalué"
                  className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ed-summary" className="block text-xs font-medium text-slate-700 mb-1.5">
                Synthèse affichée au client
              </label>
              <textarea
                id="ed-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Expliquez en une phrase où en est le dossier…"
                className="w-full text-sm px-3.5 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="ed-internal" className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                Note interne (strictement masquée au client)
              </label>
              <textarea
                id="ed-internal"
                rows={3}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Notes confidentielles de gestion interne…"
                className="w-full text-sm px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                  >
                    Supprimer ce dossier
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDeleteDossier}
                      className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                    >
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3">
                {savedNotice && (
                  <span className="text-xs font-medium text-emerald-700">
                    Enregistré
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingMeta}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {savingMeta ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Right column: Documents + Messages */}
        <div className="xl:col-span-5 space-y-6">
          {/* Documents */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Pièces justificatives
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">{dossier.documents.length}</span>
            </div>

            <ul className="divide-y divide-slate-100 mt-2">
              {dossier.documents.map((doc) => (
                <li key={doc.id} className="py-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{doc.label}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <DocumentStatusText status={doc.status} />
                        {doc.referenceUrl && (
                          <a
                            href={doc.referenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#1E3A5F] hover:underline"
                          >
                            Ouvrir le lien
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      {doc.clientNote && (
                        <p className="mt-1 text-xs text-slate-600 italic">Client : {doc.clientNote}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                      aria-label="Supprimer la pièce"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <select
                    value={doc.status}
                    onChange={(e) => handleDocStatus(doc.id, e.target.value as DocumentStatus)}
                    aria-label={`Statut de la pièce ${doc.label}`}
                    className="w-full text-xs font-medium px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 cursor-pointer"
                  >
                    {(Object.keys(DOCUMENT_STATUS_LABELS) as DocumentStatus[]).map((k) => (
                      <option key={k} value={k}>{DOCUMENT_STATUS_LABELS[k]}</option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddDoc} className="mt-4 pt-4 border-t border-slate-100 space-y-2">
              <input
                type="text"
                value={newDocLabel}
                onChange={(e) => setNewDocLabel(e.target.value)}
                placeholder="Nom de la pièce demandée…"
                className="w-full text-sm px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
              <input
                type="text"
                value={newDocDesc}
                onChange={(e) => setNewDocDesc(e.target.value)}
                placeholder="Consigne (optionnel)"
                className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
              <button
                type="submit"
                disabled={!newDocLabel.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Demander une pièce
              </button>
            </form>
          </section>

          {/* Messages */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 pb-4 border-b border-slate-100">
              Fil d’échanges client
            </h2>

            <div className="mt-4 space-y-3 max-h-72 overflow-y-auto pr-1">
              {dossier.messages.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">Aucun échange pour le moment.</p>
              ) : (
                dossier.messages.map((msg) => {
                  const isSystem = msg.authorRole === 'systeme';
                  const isAdvisor = msg.authorRole === 'conseiller';
                  if (isSystem) {
                    return (
                      <p key={msg.id} className="text-xs text-slate-500 py-1 border-y border-slate-100">
                        {msg.body} · <span className="tabular-nums">{formatFrenchDateTime(msg.createdAt)}</span>
                      </p>
                    );
                  }
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-lg px-3.5 py-2.5 text-sm ${
                        isAdvisor
                          ? 'bg-[#1E3A5F] text-white ml-6'
                          : 'bg-slate-100 text-slate-900 mr-6'
                      }`}
                    >
                      <div className={`flex items-center justify-between gap-2 text-[11px] mb-1 ${isAdvisor ? 'text-white/75' : 'text-slate-500'}`}>
                        <span className="font-medium">{msg.authorName}</span>
                        <span className="tabular-nums">{formatFrenchDateTime(msg.createdAt)}</span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.body}</p>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSendMessage} className="mt-4 pt-4 border-t border-slate-100">
              <textarea
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                rows={2}
                placeholder="Répondre au client (visible immédiatement)…"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] resize-none"
              />
              <div className="mt-2.5 flex justify-end">
                <button
                  type="submit"
                  disabled={sendingMsg || !messageBody.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {sendingMsg ? 'Envoi…' : 'Envoyer au client'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
