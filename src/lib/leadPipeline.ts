import type { Lead } from '../types';

export type CanonicalLeadStage =
  | 'new'
  | 'contacted'
  | 'showing'
  | 'contract'
  | 'closed'
  | 'rejected';

export interface PipelineColumnDef {
  id: Exclude<CanonicalLeadStage, 'rejected'>;
  title: string;
  dotColor: string;
  badgeClass: string;
  headerAccent: string;
}

export const PIPELINE_COLUMNS: PipelineColumnDef[] = [
  {
    id: 'new',
    title: 'Новые',
    dotColor: 'bg-purple-500',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    headerAccent: 'border-t-purple-500',
  },
  {
    id: 'contacted',
    title: 'В работе',
    dotColor: 'bg-indigo-500',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    headerAccent: 'border-t-indigo-500',
  },
  {
    id: 'showing',
    title: 'Показ',
    dotColor: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    headerAccent: 'border-t-amber-500',
  },
  {
    id: 'contract',
    title: 'Договор',
    dotColor: 'bg-sky-500',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    headerAccent: 'border-t-sky-500',
  },
  {
    id: 'closed',
    title: 'Успешно',
    dotColor: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    headerAccent: 'border-t-emerald-500',
  },
];

export function normalizeLeadColumn(lead: Pick<Lead, 'stage' | 'status'>): CanonicalLeadStage {
  const stageRaw = String(lead.stage || '').toLowerCase().trim();
  const statusRaw = String(lead.status || '').toLowerCase().trim();

  if (stageRaw === 'rejected' || statusRaw === 'declined' || statusRaw === 'rejected') {
    return 'rejected';
  }
  if (stageRaw === 'closed' || stageRaw === 'completed' || statusRaw === 'deal' || statusRaw === 'closed') {
    return 'closed';
  }
  if (stageRaw === 'contract' || stageRaw === 'deposit' || statusRaw === 'contract' || statusRaw === 'deposit') {
    return 'contract';
  }
  if (stageRaw === 'showing' || stageRaw === 'meeting' || stageRaw === 'negotiation' || statusRaw === 'negotiation' || statusRaw === 'showing') {
    return 'showing';
  }
  if (stageRaw === 'contacted' || stageRaw === 'in_progress' || stageRaw === 'callback' || statusRaw === 'in_progress' || statusRaw === 'contacted') {
    return 'contacted';
  }
  return 'new';
}

export function columnToStatusAndStage(col: CanonicalLeadStage): { stage: string; status: string } {
  switch (col) {
    case 'new':
      return { stage: 'new', status: 'new' };
    case 'contacted':
      return { stage: 'contacted', status: 'in_progress' };
    case 'showing':
      return { stage: 'showing', status: 'negotiation' };
    case 'contract':
      return { stage: 'contract', status: 'contract' };
    case 'closed':
      return { stage: 'closed', status: 'deal' };
    case 'rejected':
      return { stage: 'rejected', status: 'declined' };
  }
}

export function getStageTitle(col: CanonicalLeadStage): string {
  if (col === 'rejected') return 'Отказ';
  return PIPELINE_COLUMNS.find((c) => c.id === col)?.title || 'Новые';
}

export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length >= 9) return digits.slice(-9);
  return digits;
}

export function formatWhatsAppPhone(phone?: string | null): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9) return `375${digits}`;
  if (digits.startsWith('80') && digits.length === 11) return `375${digits.slice(2)}`;
  return digits;
}
