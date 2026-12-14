import { useMemo, useState, type DragEvent } from 'react';
import type { Language, RvVm, VeeamJob, VeeamTarget } from '../domain/types';
import { newVeeamJob } from '../domain/defaults';
import { scopeDataset } from '../domain/metrics';
import { newId } from '../lib/ids';
import { t } from '../lib/i18n';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { Icon } from './Icon';

type SourceRef = { kind: 'folder' | 'tag'; value: string };

interface FolderSummary {
  folder: string;
  count: number;
  sample: string[];
  custom?: boolean;
}

interface TagSummary {
  tag: string;
  count: number;
}

function collectFolders(
  vms: RvVm[],
  customFolders: string[],
): { folders: FolderSummary[]; unassigned: number } {
  const map = new Map<string, RvVm[]>();
  let unassigned = 0;
  for (const vm of vms) {
    const folder = vm.folder.trim();
    if (!folder) {
      unassigned += 1;
      continue;
    }
    const list = map.get(folder) ?? [];
    list.push(vm);
    map.set(folder, list);
  }
  const folders: FolderSummary[] = [...map.entries()].map(([folder, list]) => ({
    folder,
    count: list.length,
    sample: list.slice(0, 3).map((vm) => vm.name),
  }));
  const seen = new Set(folders.map((item) => item.folder.toLowerCase()));
  for (const raw of customFolders) {
    const folder = raw.trim();
    if (!folder || seen.has(folder.toLowerCase())) continue;
    seen.add(folder.toLowerCase());
    const prefix = `${folder.replace(/\/+$/, '')}/`.toLowerCase();
    const matches = vms.filter((vm) => {
      const vmFolder = vm.folder.trim().toLowerCase();
      return vmFolder === folder.toLowerCase() || vmFolder.startsWith(prefix);
    });
    folders.push({
      folder,
      count: matches.length,
      sample: matches.slice(0, 3).map((vm) => vm.name),
      custom: true,
    });
  }
  folders.sort((a, b) => a.folder.localeCompare(b.folder, undefined, { numeric: true }));
  return { folders, unassigned };
}

function collectTags(vms: RvVm[]): TagSummary[] {
  const map = new Map<string, { label: string; count: number }>();
  for (const vm of vms) {
    for (const raw of vm.tags ?? []) {
      const tag = raw.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else map.set(key, { label: tag, count: 1 });
    }
  }
  return [...map.values()]
    .map((item) => ({ tag: item.label, count: item.count }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
}

function splitTags(value: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of value.split(/[,;\n]/)) {
    const tag = part.trim();
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

function VmTagRow({
  vm,
  language,
  onCommit,
}: {
  vm: RvVm;
  language: Language;
  onCommit: (vmName: string, tags: string[]) => void;
}) {
  const joined = (vm.tags ?? []).join(', ');
  const [draft, setDraft] = useState({ base: joined, text: joined });
  const text = draft.base === joined ? draft.text : joined;
  const setText = (value: string) => setDraft({ base: joined, text: value });
  return (
    <div className="vm-tag-row">
      <div>
        <strong>{vm.name}</strong>
        <span className="tiny dim"> {vm.cluster}</span>
      </div>
      <input
        className="input"
        value={text}
        placeholder={t(language, 'veeam.tags.vmPlaceholder')}
        aria-label={`${vm.name} ${t(language, 'veeam.sourceTags')}`}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const tags = splitTags(text);
          setText(tags.join(', '));
          const current = (vm.tags ?? []).map((tag) => tag.trim()).join('|').toLowerCase();
          if (tags.join('|').toLowerCase() !== current) {
            onCommit(vm.name, tags);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            const tags = splitTags(text);
            setText(tags.join(', '));
            onCommit(vm.name, tags);
          }
        }}
      />
    </div>
  );
}

export function VeeamMappingBoard() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const veeam = useWorkspace((state) => state.veeam);
  const addVeeamJob = useWorkspace((state) => state.addVeeamJob);
  const updateVeeam = useWorkspace((state) => state.updateVeeam);
  const setVmTags = useWorkspace((state) => state.setVmTags);
  const showToast = useUi((state) => state.showToast);
  const language = settings.language;
  const [selected, setSelected] = useState<SourceRef | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [newTarget, setNewTarget] = useState({ site: '', folder: '', cluster: '', datastore: '' });
  const [tagSearch, setTagSearch] = useState('');
  const [newFolder, setNewFolder] = useState('');

  const scoped = useMemo(
    () => (dataset ? scopeDataset(dataset, settings.filters) : null),
    [dataset, settings.filters],
  );
  const vmsInScope = useMemo(() => scoped?.vms ?? [], [scoped]);
  const { folders, unassigned } = useMemo(
    () => collectFolders(vmsInScope, veeam.customFolders ?? []),
    [veeam.customFolders, vmsInScope],
  );
  const tags = useMemo(() => collectTags(vmsInScope), [vmsInScope]);

  const targets = useMemo(() => {
    const list: Array<VeeamTarget & { derived?: boolean }> = [...veeam.targets];
    for (const job of veeam.jobs) {
      const folder = job.destinationFolder.trim();
      if (!folder) continue;
      const exists = list.some(
        (target) =>
          target.folder.trim().toLowerCase() === folder.toLowerCase() &&
          target.site.trim().toLowerCase() === job.destinationSite.trim().toLowerCase(),
      );
      if (!exists) {
        list.push({
          id: `derived-${job.id}`,
          site: job.destinationSite,
          folder,
          cluster: job.destinationCluster,
          datastore: job.destinationDatastore,
          derived: true,
        });
      }
    }
    return list;
  }, [veeam.jobs, veeam.targets]);

  if (!dataset || !scoped) return null;

  function jobsForTarget(target: VeeamTarget): VeeamJob[] {
    return veeam.jobs.filter(
      (job) =>
        job.destinationFolder.trim().toLowerCase() === target.folder.trim().toLowerCase() &&
        job.destinationSite.trim().toLowerCase() === target.site.trim().toLowerCase(),
    );
  }

  function mapSource(source: SourceRef, target: VeeamTarget) {
    const folder = target.folder.trim();
    if (!folder) {
      showToast(t(language, 'veeam.board.missingDestination'), 'warning');
      return;
    }
    const duplicate = veeam.jobs.some((job) => {
      const sameDestination =
        job.destinationFolder.trim().toLowerCase() === folder.toLowerCase() &&
        job.destinationSite.trim().toLowerCase() === target.site.trim().toLowerCase();
      if (!sameDestination) return false;
      if (source.kind === 'folder') {
        return job.sourceFolder.trim().toLowerCase() === source.value.trim().toLowerCase();
      }
      return (job.sourceTags ?? []).some(
        (tag) => tag.trim().toLowerCase() === source.value.trim().toLowerCase(),
      );
    });
    if (duplicate) {
      showToast(t(language, 'veeam.board.duplicate'), 'warning');
      return;
    }
    const folderParts = source.value.split('/').filter(Boolean);
    const sourceSite = source.kind === 'folder' && folderParts.length > 1 ? folderParts[0] : '';
    const sourceLabel = source.kind === 'folder' ? source.value : `#${source.value}`;
    addVeeamJob(
      newVeeamJob({
        type: 'replication',
        name: t(language, 'veeam.board.autoJobName', {
          source: sourceLabel,
          destination: folder,
        }),
        sourceSite,
        sourceFolder: source.kind === 'folder' ? source.value : '',
        sourceTags: source.kind === 'tag' ? [source.value] : [],
        destinationSite: target.site,
        destinationFolder: folder,
        destinationCluster: target.cluster,
        destinationDatastore: target.datastore,
        include: true,
      }),
    );
    setSelected(null);
    showToast(t(language, 'veeam.board.jobCreated'), 'success');
  }

  function addFolder() {
    const folder = newFolder.trim();
    if (!folder) {
      showToast(t(language, 'veeam.board.missingFolder'), 'warning');
      return;
    }
    const exists = folders.some((item) => item.folder.toLowerCase() === folder.toLowerCase());
    if (!exists) {
      updateVeeam({ customFolders: [...(veeam.customFolders ?? []), folder] });
    }
    setNewFolder('');
  }

  function removeFolder(folder: string) {
    updateVeeam({
      customFolders: (veeam.customFolders ?? []).filter((item) => item !== folder),
    });
  }

  function addTarget() {
    if (!newTarget.folder.trim()) {
      showToast(t(language, 'veeam.board.missingDestination'), 'warning');
      return;
    }
    updateVeeam({
      targets: [
        ...veeam.targets,
        {
          id: newId(),
          site: newTarget.site.trim(),
          folder: newTarget.folder.trim(),
          cluster: newTarget.cluster.trim(),
          datastore: newTarget.datastore.trim(),
        },
      ],
    });
    setNewTarget({ site: '', folder: '', cluster: '', datastore: '' });
  }

  function startDrag(event: DragEvent, source: SourceRef) {
    const payload = JSON.stringify(source);
    event.dataTransfer.setData('application/x-rvtools-source', payload);
    event.dataTransfer.setData('text/plain', payload);
    event.dataTransfer.effectAllowed = 'copy';
    setSelected(source);
  }

  function handleDrop(event: DragEvent, target: VeeamTarget) {
    event.preventDefault();
    setDragOver(null);
    const payload =
      event.dataTransfer.getData('application/x-rvtools-source') ||
      event.dataTransfer.getData('text/plain');
    try {
      const source = JSON.parse(payload) as SourceRef;
      if (source && (source.kind === 'folder' || source.kind === 'tag') && source.value) {
        mapSource(source, target);
      }
    } catch {
      // Ignore drags from outside the board.
    }
  }

  const filteredVms = vmsInScope.filter((vm) =>
    `${vm.name} ${vm.cluster} ${(vm.tags ?? []).join(' ')}`
      .toLowerCase()
      .includes(tagSearch.toLowerCase()),
  );

  const sourceCard = (
    source: SourceRef,
    label: string,
    detail: string,
    onRemove?: () => void,
  ) => {
    const isSelected =
      selected?.kind === source.kind && selected.value === source.value;
    return (
      <div
        key={`${source.kind}-${source.value}`}
        className={`source-card${isSelected ? ' selected' : ''}`}
        draggable
        onDragStart={(event) => startDrag(event, source)}
      >
        <button
          type="button"
          className="source-card-main"
          onClick={() => setSelected(isSelected ? null : source)}
          aria-pressed={isSelected}
        >
          <span className={`source-kind ${source.kind}`}>
            <Icon name={source.kind === 'folder' ? 'folder' : 'tag'} size={14} />
          </span>
          <span className="source-text">
            <strong>{label}</strong>
            <small>{detail}</small>
          </span>
          {isSelected ? (
            <span className="chip active">{t(language, 'veeam.board.selected')}</span>
          ) : null}
        </button>
        {onRemove ? (
          <button
            type="button"
            className="source-card-remove"
            aria-label={`${t(language, 'veeam.board.removeFolder')} ${label}`}
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
          >
            <Icon name="trash" size={13} />
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <div className="stack" style={{ marginBottom: 16 }}>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>{t(language, 'veeam.board.title')}</h2>
            <p>{t(language, 'veeam.board.hint')}</p>
          </div>
          {selected ? (
            <span className="status-chip local-badge">
              <Icon name={selected.kind === 'folder' ? 'folder' : 'tag'} size={12} />
              {selected.kind === 'folder' ? selected.value : `#${selected.value}`}
            </span>
          ) : null}
        </div>

        <div className="replication-board">
          <div className="board-column">
            <div className="board-column-head">
              <span className="field-label">{t(language, 'veeam.board.sources')}</span>
            </div>
            <div className="source-group">
              <div className="board-subhead">
                <span>{t(language, 'veeam.board.folders')}</span>
                <span className="chip">{folders.length}</span>
              </div>
              {folders.length === 0 ? (
                <p className="field-hint">{t(language, 'veeam.board.noFolders')}</p>
              ) : (
                <div className="source-cards">
                  {folders.map((item) =>
                    sourceCard(
                      { kind: 'folder', value: item.folder },
                      item.folder,
                      `${t(language, 'veeam.board.folderVms', { count: item.count })}${
                        item.custom ? ` · ${t(language, 'veeam.board.manualFolder')}` : ''
                      }`,
                      item.custom ? () => removeFolder(item.folder) : undefined,
                    ),
                  )}
                </div>
              )}
              <div className="folder-add">
                <input
                  className="input"
                  value={newFolder}
                  placeholder={t(language, 'veeam.board.sourceFolderPlaceholder')}
                  aria-label={t(language, 'veeam.board.addSourceFolder')}
                  onChange={(event) => setNewFolder(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') addFolder();
                  }}
                />
                <button type="button" className="btn small" onClick={addFolder}>
                  <Icon name="plus" size={13} /> {t(language, 'veeam.board.addSourceFolder')}
                </button>
              </div>
              {unassigned > 0 ? (
                <p className="field-hint">
                  {t(language, 'veeam.unassignedVms', { count: unassigned })}
                </p>
              ) : null}
            </div>

            <div className="source-group">
              <div className="board-subhead">
                <span>{t(language, 'veeam.board.tags')}</span>
                <span className="chip">{tags.length}</span>
              </div>
              {tags.length === 0 ? (
                <p className="field-hint">{t(language, 'veeam.board.noTags')}</p>
              ) : (
                <div className="source-cards">
                  {tags.map((item) =>
                    sourceCard(
                      { kind: 'tag', value: item.tag },
                      `#${item.tag}`,
                      t(language, 'veeam.board.tagVms', { count: item.count }),
                    ),
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="board-column">
            <div className="board-column-head">
              <span className="field-label">{t(language, 'veeam.board.destinations')}</span>
            </div>
            {targets.length === 0 ? (
              <div className="drop-target empty">
                <span>{t(language, 'veeam.board.noDestinations')}</span>
              </div>
            ) : (
              targets.map((target) => {
                const mapped = jobsForTarget(target);
                return (
                  <div
                    key={target.id}
                    className={`drop-target${dragOver === target.id ? ' dragover' : ''}`}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'copy';
                      setDragOver(target.id);
                    }}
                    onDragLeave={() => setDragOver((current) => (current === target.id ? null : current))}
                    onDrop={(event) => handleDrop(event, target)}
                  >
                    <div className="drop-target-main">
                      <div>
                        <strong>{target.folder}</strong>
                        <span className="tiny dim">
                          {[target.site, target.cluster, target.datastore].filter(Boolean).join(' · ') ||
                            t(language, 'veeam.board.dropHint')}
                        </span>
                      </div>
                      <div className="row">
                        <button
                          type="button"
                          className="btn small"
                          disabled={!selected}
                          onClick={() => {
                            if (selected) mapSource(selected, target);
                          }}
                        >
                          {t(language, 'veeam.board.mapHere')}
                        </button>
                        {!target.derived ? (
                          <button
                            type="button"
                            className="btn small ghost danger"
                            aria-label={t(language, 'veeam.board.removeTarget')}
                            onClick={() =>
                              updateVeeam({
                                targets: veeam.targets.filter((item) => item.id !== target.id),
                              })
                            }
                          >
                            <Icon name="trash" size={13} />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="mapped-sources">
                      {mapped.length > 0 ? (
                        mapped.map((job) => (
                          <span className="chip" key={job.id}>
                            {job.sourceTags?.length
                              ? job.sourceTags.map((tag) => `#${tag}`).join(' + ')
                              : job.sourceFolder || job.name}
                          </span>
                        ))
                      ) : (
                        <span className="tiny dim">{t(language, 'veeam.board.dropHint')}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            <div className="target-form">
              <span className="field-label">{t(language, 'veeam.board.newDestination')}</span>
              <div className="target-form-grid">
                <input
                  className="input"
                  value={newTarget.folder}
                  placeholder={t(language, 'veeam.board.folderPlaceholder')}
                  aria-label={t(language, 'veeam.board.newDestination')}
                  onChange={(event) =>
                    setNewTarget({ ...newTarget, folder: event.target.value })
                  }
                />
                <input
                  className="input"
                  value={newTarget.site}
                  placeholder={t(language, 'veeam.board.sitePlaceholder')}
                  aria-label={t(language, 'veeam.site')}
                  onChange={(event) => setNewTarget({ ...newTarget, site: event.target.value })}
                />
                <input
                  className="input"
                  value={newTarget.cluster}
                  placeholder={t(language, 'veeam.board.clusterPlaceholder')}
                  aria-label={t(language, 'veeam.cluster')}
                  onChange={(event) =>
                    setNewTarget({ ...newTarget, cluster: event.target.value })
                  }
                />
                <input
                  className="input"
                  value={newTarget.datastore}
                  placeholder={t(language, 'veeam.board.datastorePlaceholder')}
                  aria-label={t(language, 'veeam.datastore')}
                  onChange={(event) =>
                    setNewTarget({ ...newTarget, datastore: event.target.value })
                  }
                />
                <button type="button" className="btn primary" onClick={addTarget}>
                  <Icon name="plus" size={14} /> {t(language, 'veeam.board.addDestination')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <details className="panel">
        <summary className="tags-summary">
          <span>
            <strong>{t(language, 'veeam.tags.title')}</strong>
            <span className="tiny dim"> · {t(language, 'veeam.tags.count', { count: tags.length })}</span>
          </span>
          <span className="status-chip">{t(language, 'veeam.tags.title')}</span>
        </summary>
        <p className="field-hint" style={{ marginTop: 8 }}>
          {t(language, 'veeam.tags.hint')}
        </p>
        <div className="search-box" style={{ margin: '8px 0' }}>
          <Icon name="search" size={14} />
          <input
            value={tagSearch}
            onChange={(event) => setTagSearch(event.target.value)}
            placeholder={t(language, 'veeam.tags.search')}
            aria-label={t(language, 'veeam.tags.search')}
          />
        </div>
        <div className="vm-tag-editor">
          {filteredVms.length === 0 ? (
            <div className="tiny dim">{t(language, 'veeam.tags.empty')}</div>
          ) : (
            filteredVms.map((vm) => (
              <VmTagRow key={vm.name} vm={vm} language={language} onCommit={setVmTags} />
            ))
          )}
        </div>
      </details>
    </div>
  );
}
