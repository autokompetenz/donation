import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  fetchPublicDossier,
  sendClientMessage,
  updateClientDocument,
} from '../api';
import type { DossierDocument, HealthStatus, PublicDossierView } from '../types';
import {
  DossierStatusText,
  DocumentStatusText,
  StepStatusText,
  formatFrenchDate,
  formatFrenchDateTime,
} from './StatusText';
import { NeonConfigNotice } from './NeonConfigNotice';

interface ClientTrackerPageProps {
  trackingCode: string;
  health: HealthStatus;
  onRetryHealth: () => void;
  checkingHealth: boolean;
  onBackHome: () => void;
}

export function ClientTrackerPage({
  trackingCode,
  health,
  onRetryHealth,
  checkingHealth,
  onBackHome,
}: ClientTrackerPageProps) {
  const [dossier, setDossier] = useState<PublicDossierView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  const [messageBody, setMessageBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgError, setMsgError] = useState('');

  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [docUrl, setDocUrl] = useState('');
  const [docNote, setDocNote] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);
  const [docError, setDocError] = useState('');

  const loadDossier = useCallback(async (silent = false) => {
    if (!health.databaseReady) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const data = await fetchPublicDossier(trackingCode);
      setDossier(data);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger ce dossier.');
      if (!silent) setDossier(null);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [trackingCode, health.databaseReady]);

  useEffect(() => {
    loadDossier(false);
  }, [loadDossier]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    if (!health.databaseReady) return;
    const code = trackingCode.trim().toUpperCase();
    const es = new EventSource(`/api/public/dossiers/${encodeURIComponent(code)}/stream`);

    es.addEventListener('connected', () => {
      setLiveConnected(true);
    });

    es.addEventListener('dossier-updated', () => {
      void loadDossier(true);
    });

    es.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      setLiveConnected(false);
      es.close();
    };
  }, [trackingCode, health.databaseReady, loadDossier]);

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = messageBody.trim();
    if (!trimmed) return;
    setSendingMsg(true);
    setMsgError('');
    try {
      await sendClientMessage(trackingCode, {
        body: trimmed,
        authorName: dossier?.clientName,
      });
      setMessageBody('');
      await loadDossier(true);
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Envoi impossible.');
    } finally {
      setSendingMsg(false);
    }
  };

  const openDocumentAction = (doc: DossierDocument) => {
    setActiveDocId(doc.id);
    setDocUrl(doc.referenceUrl);
    setDocNote(doc.clientNote);
    setDocError('');
  };

  const handleSubmitDocument = async (e: FormEvent, docId: string) => {
    e.preventDefault();
    const trimmedUrl = docUrl.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setDocError('Le lien doit commencer par https:// ou http://');
      return;
    }
    setSavingDoc(true);
    setDocError('');
    try {
      await updateClientDocument(trackingCode, docId, {
        status: 'transmis',
        referenceUrl: trimmedUrl,
        clientNote: docNote.trim(),
      });
      setActiveDocId(null);
      setDocUrl('');
      setDocNote('');
      await loadDossier(true);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Impossible de mettre à jour la pièce.');
    } finally {
      setSavingDoc(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Accueil
            </button>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="font-mono text-xs sm:text-sm font-medium text-slate-800 truncate tabular-nums">
              {trackingCode.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {health.databaseReady && dossier && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
                <span
                  className={`w-2 h-2 rounded-full ${liveConnected ? 'bg-emerald-500' : 'bg-slate-300'}`}
                  aria-hidden="true"
                />
                {liveConnected ? 'En direct' : 'Reconnexion…'}
              </span>
            )}
            <button
              type="button"
              onClick={() => loadDossier(true)}
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              title="Actualiser"
              aria-label="Actualiser le dossier"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 sm:py-10">
        {!health.databaseReady ? (
          <NeonConfigNotice health={health} onRetry={onRetryHealth} checking={checkingHealth} />
        ) : loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="bg-white border border-slate-200 rounded-xl p-6 h-40" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl h-80" />
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl h-80" />
            </div>
          </div>
        ) : error || !dossier ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-lg mx-auto">
            <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" aria-hidden="true" />
            <h1 className="mt-4 font-display text-xl font-semibold text-slate-900">
              Dossier introuvable
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {error || 'Vérifiez votre code de suivi ou rapprochez-vous de votre conseiller.'}
            </p>
            <button
              type="button"
              onClick={onBackHome}
              className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors cursor-pointer"
            >
              Saisir un autre code
            </button>
          </div>
        ) : (
          <div className="space-y-6 animate-fade-in">
            {/* Dossier summary header */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span>{dossier.category}</span>
                    <span aria-hidden="true">·</span>
                    <DossierStatusText status={dossier.status} />
                    <span aria-hidden="true">·</span>
                    <span>Mis à jour le {formatFrenchDateTime(dossier.updatedAt)}</span>
                  </div>
                  <h1 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111827] leading-[1.12]">
                    {dossier.title}
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Client : <span className="font-medium text-slate-900">{dossier.clientName}</span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    Conseiller : <span className="font-medium text-slate-900">{dossier.advisorName}</span>
                    {dossier.advisorOrganization ? ` (${dossier.advisorOrganization})` : ''}
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-slate-500">Progression</p>
                  <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums leading-tight">
                    {dossier.progressPercent}%
                  </p>
                  {dossier.dueDate && (
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      Échéance : {formatFrenchDate(dossier.dueDate)}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 h-2 w-full bg-slate-100 rounded-full overflow-hidden" role="progressbar" aria-valuenow={dossier.progressPercent} aria-valuemin={0} aria-valuemax={100}>
                <div
                  className="h-full w-full bg-[#1E3A5F] rounded-full origin-left transition-transform duration-300"
                  style={{ transform: `scaleX(${dossier.progressPercent / 100})` }}
                />
              </div>

              {dossier.summary && (
                <p className="mt-5 pt-4 border-t border-slate-100 text-sm text-slate-700 leading-relaxed">
                  {dossier.summary}
                </p>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Timeline */}
              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Étapes du dossier
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {dossier.steps.filter((s) => s.status === 'terminee').length} / {dossier.steps.length} terminées
                  </span>
                </div>

                {dossier.steps.length === 0 ? (
                  <p className="py-8 text-sm text-slate-500 text-center">
                    Les étapes de votre dossier apparaîtront ici très prochainement.
                  </p>
                ) : (
                  <ol className="mt-5 space-y-5">
                    {dossier.steps.map((step, index) => {
                      const isDone = step.status === 'terminee';
                      const isAction = step.status === 'action_requise';
                      const isCurrent = step.status === 'en_cours';
                      const isLast = index === dossier.steps.length - 1;

                      return (
                        <li key={step.id} className="relative flex gap-4">
                          {!isLast && (
                            <span
                              className={`absolute left-[11px] top-6 bottom-[-20px] w-px ${isDone ? 'bg-emerald-200' : 'bg-slate-200'}`}
                              aria-hidden="true"
                            />
                          )}
                          <div className="shrink-0 mt-0.5">
                            {isDone ? (
                              <CheckCircle2 className="w-6 h-6 text-emerald-600 bg-white" aria-hidden="true" />
                            ) : isAction ? (
                              <AlertCircle className="w-6 h-6 text-amber-600 bg-white" aria-hidden="true" />
                            ) : isCurrent ? (
                              <Clock className="w-6 h-6 text-[#1E3A5F] bg-white" aria-hidden="true" />
                            ) : (
                              <span className="w-6 h-6 rounded-full border-2 border-slate-300 bg-white flex items-center justify-center text-[11px] font-mono text-slate-400 tabular-nums">
                                {index + 1}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 pb-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className={`text-sm font-semibold ${isDone ? 'text-slate-700' : 'text-slate-900'}`}>
                                {step.title}
                              </h3>
                              <StepStatusText status={step.status} />
                            </div>
                            {step.description && (
                              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                                {step.description}
                              </p>
                            )}
                            {step.completedAt && (
                              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                                Validée le {formatFrenchDate(step.completedAt)}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              {/* Right: Documents & Messages */}
              <div className="lg:col-span-5 space-y-6">
                {/* Documents */}
                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Pièces justificatives
                    </h2>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {dossier.documents.length}
                    </span>
                  </div>

                  {dossier.documents.length === 0 ? (
                    <p className="py-6 text-sm text-slate-500">
                      Aucune pièce demandée pour le moment.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 mt-2">
                      {dossier.documents.map((doc) => {
                        const isEditing = activeDocId === doc.id;
                        const canSubmit = doc.status !== 'valide';
                        return (
                          <li key={doc.id} className="py-3.5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900">{doc.label}</p>
                                {doc.description && (
                                  <p className="mt-0.5 text-xs text-slate-500">{doc.description}</p>
                                )}
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <DocumentStatusText status={doc.status} />
                                  {doc.referenceUrl && (
                                    <>
                                      <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                                      <a
                                        href={doc.referenceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
                                      >
                                        Lien joint
                                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                      </a>
                                    </>
                                  )}
                                </div>
                                {doc.clientNote && (
                                  <p className="mt-1 text-xs text-slate-600 italic">
                                    Note : {doc.clientNote}
                                  </p>
                                )}
                              </div>
                              {canSubmit && !isEditing && (
                                <button
                                  type="button"
                                  onClick={() => openDocumentAction(doc)}
                                  className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {doc.status === 'transmis' ? 'Modifier' : 'Signaler l’envoi'}
                                </button>
                              )}
                            </div>

                            {isEditing && (
                              <form
                                onSubmit={(e) => handleSubmitDocument(e, doc.id)}
                                className="mt-3 pt-3 border-t border-slate-100 space-y-2.5"
                              >
                                <input
                                  type="url"
                                  value={docUrl}
                                  onChange={(e) => setDocUrl(e.target.value)}
                                  placeholder="Lien vers le document (https://... optionnel)"
                                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                                />
                                <input
                                  type="text"
                                  value={docNote}
                                  onChange={(e) => setDocNote(e.target.value)}
                                  placeholder="Précision pour votre conseiller (optionnel)"
                                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                                />
                                {docError && (
                                  <p className="text-xs text-red-700">{docError}</p>
                                )}
                                <div className="flex items-center gap-2">
                                  <button
                                    type="submit"
                                    disabled={savingDoc}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    {savingDoc ? 'Envoi…' : 'Marquer comme transmis'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveDocId(null)}
                                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                                  >
                                    Annuler
                                  </button>
                                </div>
                              </form>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {/* Messages */}
                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="pb-4 border-b border-slate-100">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Échanges avec votre conseiller
                    </h2>
                  </div>

                  <div className="mt-4 space-y-3 max-h-80 overflow-y-auto pr-1">
                    {dossier.messages.length === 0 ? (
                      <p className="text-sm text-slate-500 py-4">
                        Aucun message pour le moment. Posez une question à votre conseiller ci-dessous.
                      </p>
                    ) : (
                      dossier.messages.map((msg) => {
                        const isSystem = msg.authorRole === 'systeme';
                        const isClient = msg.authorRole === 'client';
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
                              isClient
                                ? 'bg-[#1E3A5F] text-white ml-6'
                                : 'bg-slate-100 text-slate-900 mr-6'
                            }`}
                          >
                            <div className={`flex items-center justify-between gap-2 text-[11px] mb-1 ${isClient ? 'text-white/75' : 'text-slate-500'}`}>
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
                      placeholder="Écrire un message à votre conseiller…"
                      className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] resize-none"
                    />
                    {msgError && <p className="mt-1.5 text-xs text-red-700">{msgError}</p>}
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="submit"
                        disabled={sendingMsg || !messageBody.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        {sendingMsg ? 'Envoi…' : 'Envoyer'}
                      </button>
                    </div>
                  </form>
                </section>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
