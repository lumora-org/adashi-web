import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNowStrict, parseISO } from 'date-fns';
import type { ContributionStatus, PayoutStatus } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toMinor(amount: string | number): bigint {
  const value = typeof amount === 'number' ? amount.toFixed(2) : String(amount ?? '0');
  const negative = value.trim().startsWith('-');
  const [whole = '0', fraction = ''] = value.replace('-', '').split('.');
  const kobo = BigInt(whole || '0') * 100n + BigInt((fraction + '00').slice(0, 2));
  return negative ? -kobo : kobo;
}

export function fromMinor(kobo: bigint): string {
  const negative = kobo < 0n;
  const absolute = negative ? -kobo : kobo;
  const whole = absolute / 100n;
  const fraction = absolute % 100n;
  return `${negative ? '-' : ''}${whole}.${fraction.toString().padStart(2, '0')}`;
}

export function addMoney(...amounts: string[]): string {
  return fromMinor(amounts.reduce((sum, value) => sum + toMinor(value), 0n));
}

export function subtractMoney(a: string, b: string): string {
  return fromMinor(toMinor(a) - toMinor(b));
}

export function multiplyMoney(amount: string, times: number): string {
  return fromMinor(toMinor(amount) * BigInt(Math.trunc(times)));
}

export function divideMoneyEqually(amount: string, count: number): { share: string; remainder: string } {
  if (count <= 0) return { share: '0.00', remainder: '0.00' };
  const total = toMinor(amount);
  const share = total / BigInt(count);
  const remainder = total - share * BigInt(count);
  return { share: fromMinor(share), remainder: fromMinor(remainder) };
}

export function formatCurrency(amount: string | number | null | undefined, options?: { compact?: boolean; decimals?: boolean }) {
  const value = Number(amount ?? 0);
  if (options?.compact && Math.abs(value) >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}m`;
  if (options?.compact && Math.abs(value) >= 1_000) return `₦${(value / 1_000).toFixed(1)}k`;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: options?.decimals === false ? 0 : 2,
    maximumFractionDigits: options?.decimals === false ? 0 : 2,
  }).format(value);
}

export function formatDate(value?: string | null, pattern = 'd MMM yyyy') {
  if (!value) return '—';
  try {
    return format(parseISO(value), pattern);
  } catch {
    return '—';
  }
}

export function formatDateTime(value?: string | null) {
  return formatDate(value, 'd MMM yyyy, h:mm a');
}

export function timeAgo(value?: string | null) {
  if (!value) return '—';
  try {
    return `${formatDistanceToNowStrict(parseISO(value))} ago`;
  } catch {
    return '—';
  }
}

export function hoursRemaining(deadline?: string | null) {
  if (!deadline) return null;
  const diff = parseISO(deadline).getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / 3_600_000);
}

export function formatCountdown(deadline?: string | null) {
  const hours = hoursRemaining(deadline);
  if (hours === null) return '—';
  if (hours <= 0) return 'Confirmation window closed';
  const days = Math.floor(hours / 24);
  const remainder = hours % 24;
  return days > 0 ? `${days}d ${remainder}h remaining` : `${remainder}h remaining`;
}

export function initials(name?: string) {
  return (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function groupCode() {
  return `ADS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export function toneForContribution(status: ContributionStatus) {
  switch (status) {
    case 'VERIFIED': return 'success';
    case 'REPORTED': return 'warning';
    case 'REJECTED':
    case 'OVERDUE': return 'danger';
    default: return 'neutral';
  }
}

export function toneForPayout(status: PayoutStatus) {
  switch (status) {
    case 'CONFIRMED_BY_MEMBER': return 'success';
    case 'CONFIRMED_BY_ORGANISER': return 'info';
    case 'SENT': return 'warning';
    case 'DISPUTED': return 'danger';
    default: return 'neutral';
  }
}

export function isConfirmed(status: PayoutStatus) {
  return status === 'CONFIRMED_BY_MEMBER' || status === 'CONFIRMED_BY_ORGANISER';
}

export function normaliseCollectionMethod(method?: string) {
  return method === 'ORGANISER_COLLECTION' || method === 'BENEFICIARY'
    ? method === 'ORGANISER_COLLECTION' ? 'ORGANISER' : 'BENEFICIARY'
    : method === 'DIRECT_BENEFICIARY_COLLECTION' ? 'BENEFICIARY' : 'ORGANISER';
}

export function frequencyToDays(frequency: string) {
  const map: Record<string, number> = { DAILY: 1, WEEKLY: 7, BIWEEKLY: 14, EVERY_TWO_WEEKS: 14, EVERY_THREE_WEEKS: 21, MONTHLY: 30 };
  return map[frequency] ?? 30;
}

export function percent(part: string | number, total: string | number) {
  const denominator = Number(total);
  if (!denominator) return 0;
  return Math.min(100, Math.round((Number(part) / denominator) * 100));
}
