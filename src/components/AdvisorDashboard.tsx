import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FolderKanban,
  LogOut,
  Plus,
  Search,
  FolderPlus,
  Home,
} from 'lucide-react';
import {
  fetchDossierDetail,
  fetchDossiers,
  getAuthToken,
  seedDossiers,
} from '../api';
import {
  type AdvisorUser,
  type DossierDetail,
  type DossierStatus,
  type DossierSummary,
} from '../types';
import { DossierStatusText, formatFrenchDate } from './StatusText';
import { AdvisorDossierEditor } from './AdvisorDossierEditor';
import { NewDossierModal } from './NewDossierModal';

interface AdvisorDashboardProps {
  user: AdvisorUser;
  onLogout: () => void;
  onOpenClientView: (trackingCode: string) => void;
  onBackHome: () => void;
}

type StatusFilter = 'all' | DossierStatus;

export function AdvisorDashboard({
  user,
  onLogout,
  onOpenClientView,
  onBackHome,
}: AdvisorDashboardProps) {
  const [dossiers, setDossiers] = useState<DossierSummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<DossierDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'merit'>('recent');
  const [showNewModal, setShowNewModal] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadList = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const list = await fetchDossiers();
      setDossiers(list);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger vos dossiers.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList(false);
  }, [loadList]);

  // Real-time SSE stream so client messages/doc uploads update advisor view instantly
  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    const es = new EventSource(`/api/dossiers/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('dossier-updated', () => {
      void loadList(true);
      setSelectedDetail((current) => {
        if (!current) return current;
        void fetchDossierDetail(current.id)
          .then((fresh) => setSelectedDetail(fresh))
          .catch(() => undefined);
        return current;
      });
    });
    return () => {
      es.close();
    };
  }, [loadList]);

  const handleOpenDossier = async (id: string) => {
    setLoadingDetail(true);
    setError('');
    try {
      const detail = await fetchDossierDetail(id);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’ouvrir le dossier.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    setError('');
    try {
      await seedDossiers();
      await loadList(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger les dossiers d’exemple.');
    } finally {
      setSeeding(false);
    }
  };

  const handleCopyShareUrl = async (id: string, code: string) => {
    const url = `${window.location.origin}/suivi/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = dossiers.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.clientName.toLowerCase().includes(q) ||
        d.trackingCode.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'merit') {
      return [...list].sort((a, b) => (b.meritScore ?? -1) - (a.meritScore ?? -1));
    }
    return list;
  }, [dossiers, search, statusFilter, sortBy]);

  const stats = useMemo(() => {
    const active = dossiers.filter((d) => d.status !== 'termine').length;
    const actionNeeded = dossiers.filter((d) => d.status === 'action_requise').length;
    const completed = dossiers.filter((d) => d.status === 'termine').length;
    const avgProgress = dossiers.length
      ? Math.round(dossiers.reduce((sum, d) => sum + d.progressPercent, 0) / dossiers.length)
      : 0;
    return { active, actionNeeded, completed, avgProgress };
  }, [dossiers]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Fixed desktop sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 bg-white border-r border-slate-200 flex-col">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            ClairDossier
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          <button
            type="button"
            onClick={() => setSelectedDetail(null)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              !selectedDetail
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
            Mes dossiers
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            Nouveau dossier
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            Portail public
          </button>
        </nav>

        <div className="p-4 border-t border-slate-200">
          <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
          <p className="text-xs text-slate-500 truncate">{user.organization || user.email}</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 w-full inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-display font-bold text-slate-900 lg:hidden">ClairDossier</span>
            <span className="text-slate-300 lg:hidden">/</span>
            <span className="text-slate-500 truncate">Espace conseiller</span>
            <span className="text-slate-300">/</span>
            <span className="font-medium text-slate-900 truncate">
              {selectedDetail ? selectedDetail.title : 'Dossiers clients'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Nouveau dossier
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              aria-label="Déconnexion"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-6 py-8 max-w-6xl w-full mx-auto">
          {error && (
            <p className="mb-6 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5" role="alert">
              {error}
            </p>
          )}

          {loadingDetail ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Chargement du dossier…
            </div>
          ) : selectedDetail ? (
            <AdvisorDossierEditor
              dossier={selectedDetail}
              onUpdated={(fresh) => {
                setSelectedDetail(fresh);
                void loadList(true);
              }}
              onDeleted={() => {
                setSelectedDetail(null);
                void loadList(false);
              }}
              onBack={() => setSelectedDetail(null)}
              onPreviewClient={onOpenClientView}
            />
          ) : (
            <div className="space-y-6 animate-fade-in">
              {/* Quiet KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="p-5">
                  <p className="text-xs text-slate-500">Dossiers actifs</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {stats.active}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500">Action requise</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                    {stats.actionNeeded}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500">Clôturés</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                    {stats.completed}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500">Avancement moyen</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#1E3A5F] tabular-nums">
                    {stats.avgProgress}%
                  </p>
                </div>
              </div>

              {/* Filter toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher un client, titre ou code…"
                    className="w-full text-sm pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                    {([
                      ['all', 'Tous'],
                      ['nouveau', 'Ouverts'],
                      ['en_cours', 'En cours'],
                      ['action_requise', 'Action requise'],
                      ['termine', 'Clôturés'],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setStatusFilter(value)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === value
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSortBy((prev) => (prev === 'recent' ? 'merit' : 'recent'))}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sortBy === 'merit'
                        ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {sortBy === 'merit' ? 'Tri : Meilleures notes' : 'Trier par mérite'}
                  </button>
                </div>
              </div>

              {/* Table / Empty / Loading */}
              {loading ? (
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 animate-pulse">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-12 px-5 flex items-center gap-4">
                      <div className="h-3 bg-slate-200 rounded w-1/4" />
                      <div className="h-3 bg-slate-100 rounded w-1/5" />
                      <div className="h-3 bg-slate-100 rounded w-1/6 ml-auto" />
                    </div>
                  ))}
                </div>
              ) : dossiers.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                  <FolderKanban className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                  <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
                    Aucun dossier pour le moment
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                    Créez votre première candidature pour générer un lien de suivi en direct, ou chargez quatre dossiers d’exemple pour la dotation de 980 000 €.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowNewModal(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Ajouter une candidature
                    </button>
                    <button
                      type="button"
                      onClick={handleSeedSamples}
                      disabled={seeding}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <FolderPlus className="w-4 h-4" aria-hidden="true" />
                      {seeding ? 'Chargement…' : 'Charger 4 candidatures d’exemple'}
                    </button>
                  </div>
                </div>
              ) : filtered.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
                  Aucun dossier ne correspond à votre recherche.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="py-3 px-5">Dossier & client</th>
                          <th className="py-3 px-4 whitespace-nowrap">Code de suivi</th>
                          <th className="py-3 px-4 whitespace-nowrap">Statut</th>
                          <th className="py-3 px-4 whitespace-nowrap text-right">Mérite</th>
                          <th className="py-3 px-4 whitespace-nowrap text-right">Avancement</th>
                          <th className="py-3 px-4 whitespace-nowrap">Échéance</th>
                          <th className="py-3 px-5 whitespace-nowrap text-right">Partage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filtered.map((d) => (
                          <tr
                            key={d.id}
                            onClick={() => handleOpenDossier(d.id)}
                            className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                          >
                            <td className="py-3 px-5 min-w-[220px]">
                              <p className="font-medium text-slate-900">{d.title}</p>
                              <p className="text-xs text-slate-500">
                                {d.clientName} · {d.category}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                              {d.trackingCode}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <DossierStatusText status={d.status} />
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-right font-mono text-xs tabular-nums">
                              {d.meritScore === null ? (
                                <span className="text-slate-400">—</span>
                              ) : (
                                <span className="font-semibold text-slate-900">{d.meritScore}/100</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-right">
                              <span className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                                {d.progressPercent}%
                              </span>
                              <span className="ml-2 text-[11px] text-slate-400 tabular-nums">
                                ({d.completedSteps}/{d.totalSteps})
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                              {formatFrenchDate(d.dueDate)}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleCopyShareUrl(d.id, d.trackingCode);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-[#1E3A5F] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                title="Copier le lien de suivi client"
                              >
                                {copiedId === d.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                                    Copié
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    Lien
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {showNewModal && (
        <NewDossierModal
          onClose={() => setShowNewModal(false)}
          onCreated={(created) => {
            setShowNewModal(false);
            setSelectedDetail(created);
            void loadList(true);
          }}
        />
      )}
    </div>
  );
}
