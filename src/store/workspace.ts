import { create } from 'zustand';
import type {
  AttachmentMeta,
  Dataset,
  EntityNote,
  ReportSectionId,
  ReportSettings,
  RunbookEntry,
  ScopeFilters,
  VeeamConfig,
  VeeamJob,
  WorkspaceSnapshot,
} from '../domain/types';
import { APP_SCHEMA_VERSION } from '../domain/types';
import {
  APP_VERSION,
  defaultSettings,
  defaultVeeam,
  emptyEntityNote,
  localizeReportDefaults,
} from '../domain/defaults';
import { uniqueStrings } from '../lib/format';

export interface WorkspaceStore {
  dataset: Dataset | null;
  settings: ReportSettings;
  datacenterNotes: Record<string, EntityNote>;
  clusterNotes: Record<string, EntityNote>;
  hostNotes: Record<string, EntityNote>;
  sectionNotes: Partial<Record<ReportSectionId, string>>;
  veeam: VeeamConfig;
  runbooks: RunbookEntry[];
  attachments: AttachmentMeta[];
  hydrated: boolean;
  lastSavedAt: string | null;
  setHydrated: (value: boolean) => void;
  hydrate: (snapshot: WorkspaceSnapshot) => void;
  setDataset: (dataset: Dataset | null) => void;
  updateSettings: (patch: Partial<ReportSettings>) => void;
  updateFilters: (patch: Partial<ScopeFilters>) => void;
  updateNarrative: (
    key: keyof ReportSettings['narrative'],
    value: string,
  ) => void;
  toggleSection: (section: ReportSectionId, enabled: boolean) => void;
  updateDatacenterNote: (name: string, patch: Partial<EntityNote>) => void;
  updateClusterNote: (name: string, patch: Partial<EntityNote>) => void;
  updateHostNote: (name: string, patch: Partial<EntityNote>) => void;
  setSectionNote: (section: ReportSectionId, value: string) => void;
  updateVeeam: (patch: Partial<VeeamConfig>) => void;
  addVeeamJob: (job: VeeamJob) => void;
  updateVeeamJob: (id: string, patch: Partial<VeeamJob>) => void;
  setVmTags: (vmName: string, tags: string[]) => void;
  removeVeeamJob: (id: string) => void;
  moveVeeamJob: (id: string, direction: -1 | 1) => void;
  addRunbook: (entry: RunbookEntry) => void;
  updateRunbook: (id: string, patch: Partial<RunbookEntry>) => void;
  removeRunbook: (id: string) => void;
  moveRunbook: (id: string, direction: -1 | 1) => void;
  addAttachment: (attachment: AttachmentMeta) => void;
  updateAttachment: (id: string, patch: Partial<AttachmentMeta>) => void;
  removeAttachment: (id: string) => void;
  setLogo: (attachment: AttachmentMeta) => void;
  replaceFromConfig: (snapshot: WorkspaceSnapshot) => void;
  resetWorkspace: () => void;
  setLastSavedAt: (value: string | null) => void;
}

function pruneFilters(dataset: Dataset | null, filters: ScopeFilters): ScopeFilters {
  if (!dataset) return filters;
  const datacenters = new Set(dataset.datacenters.map((value) => value.toLowerCase()));
  const clusters = new Set(dataset.clusters.map((value) => value.name.toLowerCase()));
  return {
    ...filters,
    datacenters: filters.datacenters.filter((value) => datacenters.has(value.toLowerCase())),
    clusters: filters.clusters.filter((value) => clusters.has(value.toLowerCase())),
  };
}

function mergeEntityNote(existing: EntityNote | undefined, patch: Partial<EntityNote>): EntityNote {
  return {
    ...(existing ?? emptyEntityNote()),
    ...patch,
  };
}

export const useWorkspace = create<WorkspaceStore>()((set, get) => ({
  dataset: null,
  settings: defaultSettings(),
  datacenterNotes: {},
  clusterNotes: {},
  hostNotes: {},
  sectionNotes: {},
  veeam: defaultVeeam(),
  runbooks: [],
  attachments: [],
  hydrated: false,
  lastSavedAt: null,
  setHydrated: (value) => set({ hydrated: value }),
  hydrate: (snapshot) =>
    set({
      dataset: snapshot.dataset,
      settings: localizeReportDefaults(snapshot.settings),
      datacenterNotes: snapshot.datacenterNotes ?? {},
      clusterNotes: snapshot.clusterNotes,
      hostNotes: snapshot.hostNotes,
      sectionNotes: snapshot.sectionNotes,
      veeam: snapshot.veeam,
      runbooks: snapshot.runbooks,
      attachments: snapshot.attachments,
      lastSavedAt: snapshot.savedAt,
    }),
  setDataset: (dataset) => {
    const current = get();
    const settings = {
      ...current.settings,
      filters: pruneFilters(dataset, current.settings.filters),
    };
    if (settings.reportDate === '') {
      settings.reportDate = new Date().toISOString().slice(0, 10);
    }
    const previousTags = new Map(
      (current.dataset?.vms ?? []).map((vm) => [vm.name.toLowerCase(), vm.tags ?? []]),
    );
    const mergedDataset =
      dataset && previousTags.size > 0
        ? {
            ...dataset,
            vms: dataset.vms.map((vm) =>
              vm.tags.length > 0
                ? vm
                : { ...vm, tags: previousTags.get(vm.name.toLowerCase()) ?? [] },
            ),
          }
        : dataset;
    set({ dataset: mergedDataset, settings });
  },
  updateSettings: (patch) =>
    set((state) => {
      const merged = { ...state.settings, ...patch };
      const settings =
        patch.language && patch.language !== state.settings.language
          ? localizeReportDefaults(merged)
          : merged;
      return { settings };
    }),
  updateFilters: (patch) =>
    set((state) => ({
      settings: {
        ...state.settings,
        filters: { ...state.settings.filters, ...patch },
      },
    })),
  updateNarrative: (key, value) =>
    set((state) => ({
      settings: {
        ...state.settings,
        narrative: { ...state.settings.narrative, [key]: value },
      },
    })),
  toggleSection: (section, enabled) =>
    set((state) => ({
      settings: {
        ...state.settings,
        sections: { ...state.settings.sections, [section]: enabled },
      },
    })),
  updateDatacenterNote: (name, patch) =>
    set((state) => ({
      datacenterNotes: {
        ...state.datacenterNotes,
        [name]: mergeEntityNote(state.datacenterNotes[name], patch),
      },
    })),
  updateClusterNote: (name, patch) =>
    set((state) => ({
      clusterNotes: {
        ...state.clusterNotes,
        [name]: mergeEntityNote(state.clusterNotes[name], patch),
      },
    })),
  updateHostNote: (name, patch) =>
    set((state) => ({
      hostNotes: {
        ...state.hostNotes,
        [name]: mergeEntityNote(state.hostNotes[name], patch),
      },
    })),
  setSectionNote: (section, value) =>
    set((state) => ({
      sectionNotes: { ...state.sectionNotes, [section]: value },
    })),
  updateVeeam: (patch) => set((state) => ({ veeam: { ...state.veeam, ...patch } })),
  addVeeamJob: (job) =>
    set((state) => ({ veeam: { ...state.veeam, jobs: [...state.veeam.jobs, job] } })),
  updateVeeamJob: (id, patch) =>
    set((state) => ({
      veeam: {
        ...state.veeam,
        jobs: state.veeam.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job)),
      },
    })),
  setVmTags: (vmName, tags) =>
    set((state) => {
      if (!state.dataset) return state;
      const cleaned = uniqueStrings(tags.map((tag) => tag.trim()).filter(Boolean));
      return {
        dataset: {
          ...state.dataset,
          vms: state.dataset.vms.map((vm) =>
            vm.name === vmName ? { ...vm, tags: cleaned } : vm,
          ),
        },
      };
    }),
  removeVeeamJob: (id) =>
    set((state) => {
      const attachments = state.attachments.filter(
        (attachment) => !(attachment.entityType === 'veeamJob' && attachment.entityId === id),
      );
      return {
        veeam: { ...state.veeam, jobs: state.veeam.jobs.filter((job) => job.id !== id) },
        attachments,
        settings: {
          ...state.settings,
          attachmentIds: state.settings.attachmentIds.filter((attachmentId) =>
            attachments.some((attachment) => attachment.id === attachmentId),
          ),
        },
      };
    }),
  moveVeeamJob: (id, direction) =>
    set((state) => {
      const jobs = [...state.veeam.jobs];
      const index = jobs.findIndex((job) => job.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= jobs.length) return state;
      [jobs[index], jobs[target]] = [jobs[target], jobs[index]];
      return { veeam: { ...state.veeam, jobs } };
    }),
  addRunbook: (entry) => set((state) => ({ runbooks: [...state.runbooks, entry] })),
  updateRunbook: (id, patch) =>
    set((state) => ({
      runbooks: state.runbooks.map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry,
      ),
    })),
  removeRunbook: (id) =>
    set((state) => ({ runbooks: state.runbooks.filter((entry) => entry.id !== id) })),
  moveRunbook: (id, direction) =>
    set((state) => {
      const list = [...state.runbooks];
      const index = list.findIndex((entry) => entry.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= list.length) return state;
      [list[index], list[target]] = [list[target], list[index]];
      return { runbooks: list };
    }),
  addAttachment: (attachment) =>
    set((state) => {
      const attachments = state.attachments.some((item) => item.id === attachment.id)
        ? state.attachments.map((item) => (item.id === attachment.id ? attachment : item))
        : [...state.attachments, attachment];
      const attachmentIds =
        attachment.kind === 'screenshot'
          ? uniqueStrings([...state.settings.attachmentIds, attachment.id])
          : state.settings.attachmentIds;
      return {
        attachments,
        settings: {
          ...state.settings,
          attachmentIds,
          logoImageId:
            attachment.kind === 'logo' ? attachment.id : state.settings.logoImageId,
        },
      };
    }),
  updateAttachment: (id, patch) =>
    set((state) => ({
      attachments: state.attachments.map((attachment) =>
        attachment.id === id ? { ...attachment, ...patch } : attachment,
      ),
    })),
  removeAttachment: (id) =>
    set((state) => {
      const attachments = state.attachments.filter((attachment) => attachment.id !== id);
      return {
        attachments,
        settings: {
          ...state.settings,
          logoImageId: state.settings.logoImageId === id ? null : state.settings.logoImageId,
          attachmentIds: state.settings.attachmentIds.filter((attachmentId) => attachmentId !== id),
        },
      };
    }),
  setLogo: (attachment) =>
    set((state) => ({
      attachments: [
        ...state.attachments.filter((item) => item.kind !== 'logo'),
        attachment,
      ],
      settings: { ...state.settings, logoImageId: attachment.id },
    })),
  replaceFromConfig: (snapshot) =>
    set({
      dataset: snapshot.dataset,
      settings: localizeReportDefaults(snapshot.settings),
      datacenterNotes: snapshot.datacenterNotes ?? {},
      clusterNotes: snapshot.clusterNotes,
      hostNotes: snapshot.hostNotes,
      sectionNotes: snapshot.sectionNotes,
      veeam: snapshot.veeam,
      runbooks: snapshot.runbooks,
      attachments: snapshot.attachments,
    }),
  resetWorkspace: () =>
    set({
      dataset: null,
      settings: defaultSettings(),
      datacenterNotes: {},
      clusterNotes: {},
      hostNotes: {},
      sectionNotes: {},
      veeam: defaultVeeam(),
      runbooks: [],
      attachments: [],
      lastSavedAt: null,
    }),
  setLastSavedAt: (value) => set({ lastSavedAt: value }),
}));

export function selectSnapshot(state: WorkspaceStore): WorkspaceSnapshot {
  return {
    schemaVersion: APP_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    dataset: state.dataset,
    settings: state.settings,
    datacenterNotes: state.datacenterNotes,
    clusterNotes: state.clusterNotes,
    hostNotes: state.hostNotes,
    sectionNotes: state.sectionNotes,
    veeam: state.veeam,
    runbooks: state.runbooks,
    attachments: state.attachments,
  };
}
