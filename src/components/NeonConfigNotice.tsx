import { Database, RefreshCw } from 'lucide-react';
import type { HealthStatus } from '../types';

interface NeonConfigNoticeProps {
  health: HealthStatus;
  onRetry: () => void;
  checking: boolean;
}

export function NeonConfigNotice({ health, onRetry, checking }: NeonConfigNoticeProps) {
  const isUnreachable = health.databaseConfigured && !health.databaseReady;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-2xl mx-auto">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 text-[#1E3A5F]">
          <Database className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-slate-900">
            {isUnreachable
              ? 'Connexion à Neon en attente'
              : 'Connectez votre base de données Neon'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {isUnreachable
              ? 'La variable DATABASE_URL est présente, mais la base de données n’a pas répondu. Vérifiez que votre chaîne de connexion PostgreSQL Neon est exacte et active.'
              : 'ClairDossier stocke vos dossiers clients, étapes, pièces justificatives et échanges dans votre base PostgreSQL Neon. Les tables sont créées automatiquement dès la première connexion.'}
          </p>

          <ol className="mt-5 space-y-2.5 text-sm text-slate-700 border-t border-slate-100 pt-4">
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">01.</span>
              <span>Récupérez votre chaîne de connexion PostgreSQL depuis votre console Neon.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">02.</span>
              <span>
                Ajoutez la variable secrète <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">DATABASE_URL</code> dans les paramètres des secrets de cet espace.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">03.</span>
              <span>Actualisez la connexion ci-dessous pour ouvrir immédiatement votre espace conseiller.</span>
            </li>
          </ol>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              disabled={checking}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
              {checking ? 'Vérification…' : 'Vérifier la connexion'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
