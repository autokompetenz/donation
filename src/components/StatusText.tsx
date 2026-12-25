import {
  CheckCircle2,
  Clock,
  AlertCircle,
  SearchCheck,
  FolderOpen,
  FileWarning,
  FileCheck2,
  Send,
} from 'lucide-react';
import {
  DOSSIER_STATUS_LABELS,
  DOCUMENT_STATUS_LABELS,
  STEP_STATUS_LABELS,
  type DossierStatus,
  type DocumentStatus,
  type StepStatus,
} from '../types';

export function DossierStatusText({ status }: { status: DossierStatus }) {
  const label = DOSSIER_STATUS_LABELS[status] ?? status;
  if (status === 'termine') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (status === 'action_requise') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (status === 'en_verification') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] whitespace-nowrap">
        <SearchCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (status === 'en_cours') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export function StepStatusText({ status }: { status: StepStatus }) {
  const label = STEP_STATUS_LABELS[status] ?? status;
  const colorClass =
    status === 'terminee'
      ? 'text-emerald-700'
      : status === 'action_requise'
        ? 'text-amber-700'
        : status === 'en_cours'
          ? 'text-[#1E3A5F]'
          : 'text-slate-500';
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${colorClass}`}>
      {label}
    </span>
  );
}

export function DocumentStatusText({ status }: { status: DocumentStatus }) {
  const label = DOCUMENT_STATUS_LABELS[status] ?? status;
  if (status === 'valide') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (status === 'a_corriger') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap">
        <FileWarning className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (status === 'transmis') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] whitespace-nowrap">
        <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export function formatFrenchDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatFrenchDateTime(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
