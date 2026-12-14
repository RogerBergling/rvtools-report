import type { Language } from '../domain/types';

export function localeFor(language: Language): string {
  return language === 'sv' ? 'sv-SE' : 'en-GB';
}

export function formatNumber(
  value: number,
  language: Language,
  maximumFractionDigits = 0,
): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(localeFor(language), {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatPct(value: number, language: Language, digits = 0): string {
  if (!Number.isFinite(value)) return '—';
  return `${formatNumber(value, language, digits)}%`;
}

export function formatMiB(valueMiB: number, language: Language): string {
  if (!Number.isFinite(valueMiB) || valueMiB <= 0) return '0 GiB';
  const gib = valueMiB / 1024;
  if (gib >= 1024) {
    return `${formatNumber(gib / 1024, language, 2)} TiB`;
  }
  if (gib >= 10) return `${formatNumber(gib, language, 1)} GiB`;
  if (gib >= 1) return `${formatNumber(gib, language, 2)} GiB`;
  return `${formatNumber(valueMiB, language, 0)} MiB`;
}

export function formatMhz(valueMhz: number, language: Language): string {
  if (!Number.isFinite(valueMhz) || valueMhz <= 0) return '—';
  if (valueMhz >= 1000) return `${formatNumber(valueMhz / 1000, language, 2)} GHz`;
  return `${formatNumber(valueMhz, language, 0)} MHz`;
}

export function formatDate(
  value: string | null | undefined,
  language: Language,
  fallback = '—',
): string {
  if (!value) return fallback;
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(localeFor(language), {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateTime(
  value: string | null | undefined,
  language: Language,
  fallback = '—',
): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(localeFor(language), {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

export function todayLong(language: Language): string {
  return new Intl.DateTimeFormat(localeFor(language), {
    year: 'numeric',
    month: 'long',
    day: '2-digit',
  }).format(new Date());
}

export function slugify(value: string, fallback = 'rvtools-report'): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || fallback;
}

export function stripControlCharacters(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('');
}

export function sanitizeFilename(value: string, fallback = 'rvtools-report'): string {
  const cleaned = stripControlCharacters(value)
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1))}…`;
}

export function parsePatterns(value: string): string[] {
  return value
    .split(/[,;\n]/)
    .map((pattern) => pattern.trim())
    .filter(Boolean);
}

export function globToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

export function matchesPatterns(value: string, patterns: string[]): boolean {
  return patterns.some((pattern) => globToRegExp(pattern).test(value));
}

export function sortByName<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function uniqueStrings(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const normalized = value?.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function sum(values: number[]): number {
  return values.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);
}

export function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  if (!denominator || !Number.isFinite(numerator) || !Number.isFinite(denominator)) return fallback;
  return numerator / denominator;
}

export function formatBytes(bytes: number, language: Language): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${formatNumber(value, language, index === 0 ? 0 : 1)} ${units[index]}`;
}
