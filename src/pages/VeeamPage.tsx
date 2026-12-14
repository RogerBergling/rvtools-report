import { useMemo, useState } from 'react';
import type { VeeamJob } from '../domain/types';
import { newVeeamJob } from '../domain/defaults';
import { scopeDataset, veeamCoverage } from '../domain/metrics';
import { formatNumber, formatPct } from '../lib/format';
import { t } from '../lib/i18n';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { buildVeeamDiagramFromJobs, diagramToSvg } from '../diagrams';
import { availableDiagrams, buildDiagramArchive } from '../export/drawio';
import { downloadBlob } from '../lib/download';
import { Icon } from '../components/Icon';
import { ScreenshotUploader } from '../components/ScreenshotUploader';
import { VeeamMappingBoard } from '../components/VeeamMappingBoard';
import { PageHeader, EmptyState, Toggle } from '../components/ui';

function TagListInput({
  value,
  onChange,
  language,
}: {
  value: string[];
  onChange: (values: string[]) => void;
  language: 'en' | 'sv';
}) {
  const joined = value.join(', ');
  const [draft, setDraft] = useState({ base: joined, text: joined });
  const text = draft.base === joined ? draft.text : joined;
  const setText = (next: string) => setDraft({ base: joined, text: next });
  const commit = () => {
    const seen = new Set<string>();
    const next: string[] = [];
    for (const part of text.split(/[,;\n]/)) {
      const tag = part.trim();
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) continue;
      seen.add(key);
      next.push(tag);
    }
    setText(next.join(', '));
    if (next.join('|') !== value.join('|')) onChange(next);
  };
  return (
    <>
      <input
        className="input"
        value={text}
        placeholder={t(language, 'veeam.sourceTagsPlaceholder')}
        aria-label={t(language, 'veeam.sourceTags')}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit();
        }}
      />
      <p className="field-hint">{t(language, 'veeam.sourceTagsHint')}</p>
    </>
  );
}

function JobCard({
  job,
  index,
  total,
  language,
  vms,
  scopedVmCount,
  matchedCount,
}: {
  job: VeeamJob;
  index: number;
  total: number;
  language: 'en' | 'sv';
  vms: Array<{ name: string; cluster: string; host: string }>;
  scopedVmCount: number;
  matchedCount: number;
}) {
  const updateJob = useWorkspace((state) => state.updateVeeamJob);
  const removeJob = useWorkspace((state) => state.removeVeeamJob);
  const moveJob = useWorkspace((state) => state.moveVeeamJob);
  const [search, setSearch] = useState('');
  const filteredVms = vms.filter((vm) =>
    `${vm.name} ${vm.cluster} ${vm.host}`.toLowerCase().includes(search.toLowerCase()),
  );
  const selected = new Set(job.vmNames);
  return (
    <article className="job-card">
      <div className="job-head">
        <div className="row" style={{ gap: 10 }}>
          <span className="job-index">{String(index + 1).padStart(2, '0')}</span>
          <div className="job-title">
            <strong>{job.name || t(language, 'veeam.job')}</strong>
            <span>
              {job.type === 'replication' ? t(language, 'veeam.type.replication') : t(language, 'veeam.type.backupCopy')}
              {' · '}
              {job.sourceSite || '—'} → {job.destinationSite || '—'}
              {' · '}
              {matchedCount} {t(language, 'report.metric.vms').toLowerCase()}
            </span>
          </div>
        </div>
        <div className="row">
          <Toggle
            checked={job.include}
            onChange={(checked) => updateJob(job.id, { include: checked })}
            label={t(language, 'veeam.include')}
          />
          <button
            type="button"
            className="btn small icon ghost"
            onClick={() => moveJob(job.id, -1)}
            disabled={index === 0}
            aria-label={t(language, 'veeam.moveUp')}
          >
            <Icon name="arrowUp" size={14} />
          </button>
          <button
            type="button"
            className="btn small icon ghost"
            onClick={() => moveJob(job.id, 1)}
            disabled={index === total - 1}
            aria-label={t(language, 'veeam.moveDown')}
          >
            <Icon name="arrowDown" size={14} />
          </button>
          <button
            type="button"
            className="btn small icon danger"
            onClick={() => {
              if (window.confirm(t(language, 'veeam.deleteConfirm'))) removeJob(job.id);
            }}
            aria-label={t(language, 'app.delete')}
          >
            <Icon name="trash" size={14} />
          </button>
        </div>
      </div>
      <div className="job-body">
        <div className="job-form">
          <div className="field span-2">
            <label>{t(language, 'veeam.jobName')}</label>
            <input
              className="input"
              value={job.name}
              onChange={(event) => updateJob(job.id, { name: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.type')}</label>
            <select
              className="select"
              value={job.type}
              onChange={(event) =>
                updateJob(job.id, { type: event.target.value as VeeamJob['type'] })
              }
            >
              <option value="replication">{t(language, 'veeam.type.replication')}</option>
              <option value="backupCopy">{t(language, 'veeam.type.backupCopy')}</option>
            </select>
          </div>
          <div className="field">
            <label>{t(language, 'veeam.schedule')}</label>
            <input
              className="input"
              value={job.schedule}
              placeholder={t(language, 'veeam.schedulePlaceholder')}
              onChange={(event) => updateJob(job.id, { schedule: event.target.value })}
            />
          </div>

          <div className="field span-2">
            <div className="field-label" style={{ color: 'var(--accent)' }}>
              {t(language, 'veeam.source')}
            </div>
          </div>
          <div className="field">
            <label>{t(language, 'veeam.site')}</label>
            <input
              className="input"
              value={job.sourceSite}
              placeholder="PROD"
              onChange={(event) => updateJob(job.id, { sourceSite: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.platform')}</label>
            <input
              className="input"
              value={job.sourcePlatform}
              placeholder="VMware vSphere 8"
              onChange={(event) => updateJob(job.id, { sourcePlatform: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.folder')}</label>
            <input
              className="input"
              value={job.sourceFolder}
              placeholder="/PROD/Applications"
              onChange={(event) => updateJob(job.id, { sourceFolder: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.cluster')}</label>
            <input
              className="input"
              value={job.sourceCluster}
              list="source-cluster-options"
              placeholder="PROD-CLUSTER"
              onChange={(event) => updateJob(job.id, { sourceCluster: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.datastore')}</label>
            <input
              className="input"
              value={job.sourceDatastore}
              placeholder="PROD-VOL01 / PROD-REPO-01"
              onChange={(event) => updateJob(job.id, { sourceDatastore: event.target.value })}
            />
          </div>

          <div className="field span-2">
            <div className="field-label" style={{ color: 'var(--accent)' }}>
              {t(language, 'veeam.destination')}
            </div>
          </div>
          <div className="field">
            <label>{t(language, 'veeam.site')}</label>
            <input
              className="input"
              value={job.destinationSite}
              placeholder="DR"
              onChange={(event) => updateJob(job.id, { destinationSite: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.platform')}</label>
            <input
              className="input"
              value={job.destinationPlatform}
              placeholder={t(language, 'veeam.platformRepoPlaceholder')}
              onChange={(event) => updateJob(job.id, { destinationPlatform: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.folder')}</label>
            <input
              className="input"
              value={job.destinationFolder}
              placeholder="/DR/Replicas"
              onChange={(event) => updateJob(job.id, { destinationFolder: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.cluster')}</label>
            <input
              className="input"
              value={job.destinationCluster}
              placeholder="DR-CLUSTER"
              onChange={(event) => updateJob(job.id, { destinationCluster: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.datastore')}</label>
            <input
              className="input"
              value={job.destinationDatastore}
              placeholder="DR-VOL01 / DR-REPO-01"
              onChange={(event) => updateJob(job.id, { destinationDatastore: event.target.value })}
            />
          </div>

          <div className="field">
            <label>{t(language, 'veeam.retention')}</label>
            <input
              className="input"
              value={job.retention}
              placeholder={t(language, 'veeam.retentionPlaceholder')}
              onChange={(event) => updateJob(job.id, { retention: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.rpo')}</label>
            <input
              className="input"
              type="number"
              min={0}
              value={job.rpoMinutes ?? ''}
              onChange={(event) =>
                updateJob(job.id, {
                  rpoMinutes: event.target.value ? Number(event.target.value) : null,
                })
              }
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.lastRun')}</label>
            <input
              className="input"
              type="datetime-local"
              value={job.lastRun ? job.lastRun.slice(0, 16) : ''}
              onChange={(event) =>
                updateJob(job.id, {
                  lastRun: event.target.value ? new Date(event.target.value).toISOString() : '',
                })
              }
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.lastResult')}</label>
            <select
              className="select"
              value={job.lastResult}
              onChange={(event) =>
                updateJob(job.id, { lastResult: event.target.value as VeeamJob['lastResult'] })
              }
            >
              <option value="success">{t(language, 'veeam.result.success')}</option>
              <option value="warning">{t(language, 'veeam.result.warning')}</option>
              <option value="failed">{t(language, 'veeam.result.failed')}</option>
              <option value="unknown">{t(language, 'veeam.result.unknown')}</option>
            </select>
          </div>
          <div className="field">
            <label>{t(language, 'veeam.duration')}</label>
            <input
              className="input"
              value={job.lastDuration}
              placeholder="18 min"
              onChange={(event) => updateJob(job.id, { lastDuration: event.target.value })}
            />
          </div>
          <div className="field">
            <label>{t(language, 'veeam.restoreVerified')}</label>
            <select
              className="select"
              value={job.restoreVerified}
              onChange={(event) =>
                updateJob(job.id, {
                  restoreVerified: event.target.value as VeeamJob['restoreVerified'],
                })
              }
            >
              <option value="yes">{t(language, 'veeam.verified.yes')}</option>
              <option value="no">{t(language, 'veeam.verified.no')}</option>
              <option value="unknown">{t(language, 'veeam.verified.unknown')}</option>
            </select>
          </div>
          <div className="field span-2">
            <label>{t(language, 'veeam.vmPatterns')}</label>
            <input
              className="input"
              value={job.vmPatterns}
              placeholder="APP-*, SQL-*"
              onChange={(event) => updateJob(job.id, { vmPatterns: event.target.value })}
            />
            <p className="field-hint">{t(language, 'veeam.vmPatternsHint')}</p>
          </div>
          <div className="field span-2">
            <label>{t(language, 'veeam.sourceTags')}</label>
            <TagListInput
              value={job.sourceTags ?? []}
              language={language}
              onChange={(sourceTags) => updateJob(job.id, { sourceTags })}
            />
          </div>
          <div className="field span-2">
            <label>{t(language, 'veeam.notes')}</label>
            <textarea
              className="textarea"
              value={job.notes}
              onChange={(event) => updateJob(job.id, { notes: event.target.value })}
            />
          </div>
        </div>

        <div className="entity-side">
          <div className="coverage-summary">
            <div className="row between">
              <span className="field-label">{t(language, 'veeam.vmSelection')}</span>
              <span className="chip">{job.vmNames.length} {t(language, 'veeam.selected')}</span>
            </div>
            <p className="field-hint">{t(language, 'veeam.vmSelectionHint')}</p>
            <div className="search-box" style={{ marginBottom: 6 }}>
              <Icon name="search" size={14} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t(language, 'app.search')}
                aria-label={t(language, 'app.search')}
              />
            </div>
            <div className="vm-picker">
              {filteredVms.length === 0 ? (
                <div className="tiny dim">{t(language, 'veeam.noMatches')}</div>
              ) : (
                filteredVms.map((vm) => (
                  <label key={`${job.id}-${vm.name}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(vm.name)}
                      onChange={() => {
                        updateJob(job.id, {
                          vmNames: selected.has(vm.name)
                            ? job.vmNames.filter((name) => name !== vm.name)
                            : [...job.vmNames, vm.name],
                        });
                      }}
                    />
                    <span>{vm.name}</span>
                    <span className="tiny dim">{vm.cluster}</span>
                  </label>
                ))
              )}
            </div>
            <div className="tiny dim" style={{ marginTop: 6 }}>
              {t(language, 'veeam.scopeVms', { count: scopedVmCount })}
            </div>
          </div>
          <ScreenshotUploader
            section="veeam"
            entityType="veeamJob"
            entityId={job.id}
            label={t(language, 'report.screenshots')}
          />
        </div>
      </div>
    </article>
  );
}

export function VeeamPage() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const veeam = useWorkspace((state) => state.veeam);
  const addVeeamJob = useWorkspace((state) => state.addVeeamJob);
  const updateVeeam = useWorkspace((state) => state.updateVeeam);
  const setPage = useUi((state) => state.setPage);
  const showToast = useUi((state) => state.showToast);
  const language = settings.language;
  const scoped = useMemo(
    () => (dataset ? scopeDataset(dataset, settings.filters) : null),
    [dataset, settings.filters],
  );
  const coverage = useMemo(
    () => (scoped ? veeamCoverage(scoped, veeam.jobs) : null),
    [scoped, veeam.jobs],
  );
  const veeamDiagram = useMemo(
    () =>
      coverage && veeam.jobs.length > 0
        ? buildVeeamDiagramFromJobs(veeam.jobs, coverage, language)
        : null,
    [coverage, language, veeam.jobs],
  );

  function addJob(type: VeeamJob['type']) {
    addVeeamJob(
      newVeeamJob({
        type,
        name: t(language, type === 'backupCopy' ? 'veeam.newBackupCopyJob' : 'veeam.newReplicationJob'),
      }),
    );
    showToast(t(language, 'veeam.jobAdded'), 'success');
    window.setTimeout(() => {
      const cards = document.querySelectorAll('.job-card');
      cards[cards.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }

  if (!dataset || !scoped || !coverage) {
    return (
      <div>
        <PageHeader
          eyebrow={t(language, 'veeam.eyebrow')}
          title={t(language, 'veeam.title')}
          subtitle={t(language, 'veeam.subtitle')}
        />
        <EmptyState
          icon={<Icon name="veeam" size={24} />}
          title={t(language, 'app.importFirst')}
          description={t(language, 'veeam.importFirstDescription')}
          action={
            <button type="button" className="btn primary" onClick={() => setPage('import')}>
              <Icon name="upload" size={16} /> {t(language, 'nav.import')}
            </button>
          }
        />
      </div>
    );
  }

  async function downloadDiagram() {
    if (!veeamDiagram || !scoped || !coverage) return;
    try {
      const diagrams = availableDiagrams(scoped, settings, coverage, veeam.jobs).filter(
        (diagram) => diagram.id === 'veeam',
      );
      if (diagrams.length === 0) {
        showToast(t(language, 'drawio.noData'), 'warning');
        return;
      }
      const archive = await buildDiagramArchive(
        diagrams,
        settings.customerName || settings.title,
        settings.language,
      );
      downloadBlob(archive.blob, archive.filename);
    } catch {
      showToast(t(language, 'error.export'), 'danger');
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(language, 'veeam.eyebrow')}
        title={t(language, 'veeam.title')}
        subtitle={t(language, 'veeam.subtitle')}
        actions={
          <>
            <button
              type="button"
              className="btn small"
              onClick={() => addJob('replication')}
            >
              <Icon name="plus" size={14} /> {t(language, 'veeam.addReplication')}
            </button>
            <button
              type="button"
              className="btn small"
              onClick={() => addJob('backupCopy')}
            >
              <Icon name="plus" size={14} /> {t(language, 'veeam.addBackupCopy')}
            </button>
            <button type="button" className="btn primary" onClick={() => setPage('preview')}>
              <Icon name="eye" size={16} /> {t(language, 'app.preview')}
            </button>
          </>
        }
      />

      <VeeamMappingBoard />

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>{t(language, 'veeam.coverage')}</h2>
              <p>{t(language, 'veeam.coverageHint')}</p>
            </div>
          </div>
          <div className="row between" style={{ alignItems: 'flex-end' }}>
            <div>
              <div className="big" style={{ fontSize: '2.2rem', fontWeight: 680, letterSpacing: '-0.04em' }}>
                {formatPct(coverage.coveragePct, language)}
              </div>
              <div className="small muted">
                {t(language, 'veeam.coverageValue', {
                  protected: coverage.protectedCount,
                  total: coverage.totalVms,
                })}
              </div>
            </div>
            <span className="chip">
              {formatNumber(coverage.unprotectedVmNames.length, language)} {t(language, 'report.unprotected').toLowerCase()}
            </span>
          </div>
          <p className="field-hint" style={{ marginTop: 8 }}>
            {t(language, 'report.veeamCoverageNote')}
          </p>
          <div className="coverage-bar" style={{ marginTop: 12 }}>
            <span style={{ width: `${Math.min(100, coverage.coveragePct)}%` }} />
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div>
              <span className="field-label">{t(language, 'report.protected')}</span>
              <strong style={{ display: 'block', fontSize: '1.15rem' }}>{coverage.protectedCount}</strong>
            </div>
            <div>
              <span className="field-label">{t(language, 'report.unprotected')}</span>
              <strong style={{ display: 'block', fontSize: '1.15rem' }}>{coverage.unprotectedVmNames.length}</strong>
            </div>
          </div>
          {coverage.unprotectedVmNames.length > 0 ? (
            <details style={{ marginTop: 8 }}>
              <summary className="small muted">{t(language, 'veeam.unprotected')}</summary>
              <div className="chips" style={{ marginTop: 6 }}>
                {coverage.unprotectedVmNames.slice(0, 40).map((name) => (
                  <span className="chip" key={name}>{name}</span>
                ))}
              </div>
            </details>
          ) : null}
        </div>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>{t(language, 'veeam.diagram')}</h2>
              <p>{t(language, 'drawio.hint')}</p>
            </div>
            <button type="button" className="btn small" onClick={() => void downloadDiagram()} disabled={!veeamDiagram}>
              <Icon name="download" size={14} /> {t(language, 'drawio.downloadZip')}
            </button>
          </div>
          {veeamDiagram ? (
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(diagramToSvg(veeamDiagram))}`}
              alt={veeamDiagram.title}
              style={{ width: '100%', height: 'auto', border: '1px solid var(--line)', borderRadius: 10, background: '#fff' }}
            />
          ) : (
            <div className="callout">{t(language, 'veeam.noJobs')}</div>
          )}
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>{t(language, 'veeam.intro')}</h2>
              <p>{t(language, 'veeam.introHint')}</p>
            </div>
          </div>
          <textarea
            className="textarea"
            value={veeam.intro}
            placeholder={t(language, 'veeam.introPlaceholder')}
            onChange={(event) => updateVeeam({ intro: event.target.value })}
          />
        </div>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>{t(language, 'veeam.notesLabel')}</h2>
              <p>{t(language, 'veeam.notesHint')}</p>
            </div>
          </div>
          <textarea
            className="textarea"
            value={veeam.notes}
            onChange={(event) => updateVeeam({ notes: event.target.value })}
          />
        </div>
      </div>

      <datalist id="source-cluster-options">
        {dataset.clusters.map((cluster) => (
          <option value={cluster.name} key={cluster.name} />
        ))}
      </datalist>

      {veeam.jobs.length === 0 ? (
        <EmptyState
          icon={<Icon name="veeam" size={24} />}
          title={t(language, 'veeam.noJobs')}
          description={t(language, 'veeam.noJobsHint')}
          action={
            <button
              type="button"
              className="btn primary"
              onClick={() => addJob('replication')}
            >
              <Icon name="plus" size={16} /> {t(language, 'veeam.addJob')}
            </button>
          }
        />
      ) : (
        veeam.jobs.map((job, index) => (
          <JobCard
            key={job.id}
            job={job}
            index={index}
            total={veeam.jobs.length}
            language={language}
            vms={scoped.vms.map((vm) => ({ name: vm.name, cluster: vm.cluster, host: vm.host }))}
            scopedVmCount={scoped.vms.length}
            matchedCount={coverage.matchedByJob[job.id]?.length ?? 0}
          />
        ))
      )}
    </div>
  );
}
