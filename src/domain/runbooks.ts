import type { RunbookEntry, RunbookLanguage } from './types';
import { newId } from '../lib/ids';

export const RUNBOOK_LANGUAGES: Array<{ value: RunbookLanguage; label: string }> = [
  { value: 'powershell', label: 'PowerShell' },
  { value: 'bash', label: 'Bash' },
  { value: 'haproxy', label: 'HAProxy' },
  { value: 'yaml', label: 'YAML' },
  { value: 'json', label: 'JSON' },
  { value: 'ini', label: 'INI / CFG' },
  { value: 'text', label: 'TEXT' },
  { value: 'other', label: 'CODE' },
];

export function runbookLanguageLabel(language: string): string {
  return RUNBOOK_LANGUAGES.find((item) => item.value === language)?.label ?? language.toUpperCase();
}

export function newRunbook(partial: Partial<RunbookEntry> = {}): RunbookEntry {
  return {
    id: newId(),
    include: true,
    title: 'New script or runbook',
    language: 'powershell',
    description: '',
    code: '',
    ...partial,
  };
}
