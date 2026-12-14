import { useMemo, useRef, useState } from 'react';
import type { AttachmentMeta, ReportSectionId } from '../domain/types';
import { REPORT_SECTION_ORDER } from '../domain/types';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { deleteImageBlob } from '../lib/db';
import { uploadImageAttachment } from '../lib/upload';
import { useAttachmentUrls } from '../hooks/useAttachmentUrls';
import { reportSectionTitle, t } from '../lib/i18n';
import { Icon } from './Icon';

function entityValue(attachment: AttachmentMeta): string {
  if (!attachment.entityType || !attachment.entityId) return '';
  return `${attachment.entityType}::${attachment.entityId}`;
}

function parseEntity(value: string): {
  entityType: AttachmentMeta['entityType'];
  entityId?: string;
} {
  if (!value) return { entityType: undefined, entityId: undefined };
  const [entityType, ...rest] = value.split('::');
  const entityId = rest.join('::');
  if (
    entityType === 'datacenter' ||
    entityType === 'cluster' ||
    entityType === 'host' ||
    entityType === 'veeamJob'
  ) {
    return { entityType, entityId };
  }
  return { entityType: undefined, entityId: undefined };
}

export function MediaManager() {
  const attachments = useWorkspace((state) => state.attachments);
  const dataset = useWorkspace((state) => state.dataset);
  const language = useWorkspace((state) => state.settings.language);
  const jobs = useWorkspace((state) => state.veeam.jobs);
  const addAttachment = useWorkspace((state) => state.addAttachment);
  const updateAttachment = useWorkspace((state) => state.updateAttachment);
  const removeAttachment = useWorkspace((state) => state.removeAttachment);
  const showToast = useUi((state) => state.showToast);
  const inputRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<ReportSectionId>('executiveSummary');
  const [entity, setEntity] = useState('');
  const [busy, setBusy] = useState(false);
  const screenshots = attachments.filter((attachment) => attachment.kind === 'screenshot');
  const urls = useAttachmentUrls(screenshots.map((attachment) => attachment.id));
  const entityOptions = useMemo(() => {
    if (section === 'datacenters' && dataset) {
      return dataset.datacenters.map((datacenter) => ({
        value: `datacenter::${datacenter}`,
        label: `${t(language, 'report.datacenterLabel')} · ${datacenter}`,
      }));
    }
    if (section === 'clusters' && dataset) {
      return dataset.clusters.map((cluster) => ({
        value: `cluster::${cluster.name}`,
        label: `${t(language, 'report.clusterLabel')} · ${cluster.name}`,
      }));
    }
    if (section === 'hosts' && dataset) {
      return dataset.hosts.map((host) => ({
        value: `host::${host.name}`,
        label: `${t(language, 'report.hostLabel')} · ${host.name}`,
      }));
    }
    if (section === 'veeam') {
      return jobs.map((job) => ({
        value: `veeamJob::${job.id}`,
        label: `${t(language, 'report.veeamLabel')} · ${job.name}`,
      }));
    }
    return [];
  }, [dataset, jobs, language, section]);

  async function ingest(files: FileList | File[]) {
    if (!dataset) {
      showToast(t(language, 'app.importFirst'), 'warning');
      return;
    }
    setBusy(true);
    let added = 0;
    try {
      const entityValue = parseEntity(entity);
      for (const file of Array.from(files)) {
        try {
          const attachment = await uploadImageAttachment(file, {
            section,
            entityType: entityValue.entityType,
            entityId: entityValue.entityId,
            language,
          });
          addAttachment(attachment);
          added += 1;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'unknown';
          showToast(
            message === 'image-too-large'
              ? t(language, 'media.imageTooLargeShort')
              : message === 'unsupported-image-type'
                ? t(language, 'media.unsupported')
                : t(language, 'media.processing'),
            'danger',
          );
        }
      }
      if (added > 0) showToast(t(language, 'media.added', { count: added }), 'success');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function remove(attachment: AttachmentMeta) {
    if (!window.confirm(t(language, 'media.removeConfirm', { caption: attachment.caption }))) return;
    removeAttachment(attachment.id);
    await deleteImageBlob(attachment.id);
  }

  function updateEntity(attachment: AttachmentMeta, value: string) {
    const parsed = parseEntity(value);
    updateAttachment(attachment.id, {
      entityType: parsed.entityType,
      entityId: parsed.entityId,
    });
  }

  return (
    <div className="stack">
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>{t(language, 'setup.media.title')}</h2>
            <p>{t(language, 'setup.media.hint')}</p>
          </div>
          <span className="status-chip local-badge">
            <Icon name="lock" size={12} /> {t(language, 'app.localOnly')}
          </span>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="media-section">{t(language, 'setup.media.section')}</label>
            <select
              id="media-section"
              className="select"
              value={section}
              onChange={(event) => {
                setSection(event.target.value as ReportSectionId);
                setEntity('');
              }}
            >
              {REPORT_SECTION_ORDER.filter((id) => id !== 'cover').map((id) => (
                <option value={id} key={id}>
                  {reportSectionTitle(language, id)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="media-entity">{t(language, 'setup.media.entity')}</label>
            <select
              id="media-entity"
              className="select"
              value={entity}
              onChange={(event) => setEntity(event.target.value)}
              disabled={entityOptions.length === 0}
            >
              <option value="">{t(language, 'media.sectionOnly')}</option>
              {entityOptions.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div
          className="upload-strip"
          style={{ marginTop: 12 }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (event.dataTransfer.files.length > 0) void ingest(event.dataTransfer.files);
          }}
        >
          <div>
            <strong className="small">{t(language, 'media.dropTitle')}</strong>
            <div className="tiny dim">{t(language, 'media.dropHint')}</div>
          </div>
          <button
            type="button"
            className="btn primary"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Icon name="upload" size={15} />
            {busy ? t(language, 'media.optimising') : t(language, 'media.chooseImages')}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            hidden
            onChange={(event) => {
              if (event.target.files) void ingest(event.target.files);
            }}
          />
        </div>
      </div>

      {screenshots.length === 0 ? (
        <div className="panel">
          <div className="empty-state" style={{ minHeight: 180, border: 0, background: 'transparent' }}>
            <div className="empty-icon">
              <Icon name="image" size={24} />
            </div>
            <h2>{t(language, 'media.emptyTitle')}</h2>
            <p>{t(language, 'media.emptyBody')}</p>
          </div>
        </div>
      ) : (
        <div className="media-grid">
          {screenshots.map((attachment) => {
            const sectionEntityOptions =
              attachment.section === 'datacenters'
                ? dataset?.datacenters.map((datacenter) => ({
                    value: `datacenter::${datacenter}`,
                    label: `${t(language, 'report.datacenterLabel')} · ${datacenter}`,
                  })) ?? []
                : attachment.section === 'clusters'
                ? dataset?.clusters.map((cluster) => ({
                    value: `cluster::${cluster.name}`,
                    label: `${t(language, 'report.clusterLabel')} · ${cluster.name}`,
                  })) ?? []
                : attachment.section === 'hosts'
                  ? dataset?.hosts.map((host) => ({
                      value: `host::${host.name}`,
                      label: `${t(language, 'report.hostLabel')} · ${host.name}`,
                    })) ?? []
                  : attachment.section === 'veeam'
                    ? jobs.map((job) => ({
                        value: `veeamJob::${job.id}`,
                        label: `${t(language, 'report.veeamLabel')} · ${job.name}`,
                      }))
                    : [];
            return (
              <div className="attachment-card" key={attachment.id}>
                {urls.get(attachment.id) ? (
                  <img src={urls.get(attachment.id)} alt={attachment.alt} loading="lazy" />
                ) : (
                  <div
                    className="report-image-missing"
                    style={{ height: 150, display: 'grid', placeItems: 'center' }}
                  >
                    {t(language, 'app.loading')}
                  </div>
                )}
                <div className="attachment-body">
                  <input
                    className="input"
                    value={attachment.caption}
                    aria-label={t(language, 'media.captionPlaceholder')}
                    placeholder={t(language, 'media.captionPlaceholder')}
                    onChange={(event) =>
                      updateAttachment(attachment.id, { caption: event.target.value })
                    }
                  />
                  <input
                    className="input"
                    value={attachment.alt}
                    aria-label={t(language, 'media.altPlaceholder')}
                    placeholder={t(language, 'media.altPlaceholder')}
                    onChange={(event) =>
                      updateAttachment(attachment.id, {
                        alt: event.target.value,
                        caption: attachment.caption || event.target.value,
                      })
                    }
                  />
                  <textarea
                    className="textarea"
                    style={{ minHeight: 58, fontSize: '0.74rem' }}
                    value={attachment.notes ?? ''}
                    aria-label={t(language, 'media.notesLabel')}
                    placeholder={t(language, 'media.notesPlaceholder')}
                    onChange={(event) =>
                      updateAttachment(attachment.id, { notes: event.target.value })
                    }
                  />
                  <select
                    className="select"
                    value={attachment.section}
                    aria-label={t(language, 'setup.media.section')}
                    onChange={(event) =>
                      updateAttachment(attachment.id, {
                        section: event.target.value as ReportSectionId,
                        entityType: undefined,
                        entityId: undefined,
                      })
                    }
                  >
                    {REPORT_SECTION_ORDER.filter((id) => id !== 'cover').map((id) => (
                      <option value={id} key={id}>
                        {reportSectionTitle(language, id)}
                      </option>
                    ))}
                  </select>
                  {sectionEntityOptions.length > 0 ? (
                    <select
                      className="select"
                      value={entityValue(attachment)}
                      aria-label={t(language, 'setup.media.entity')}
                      onChange={(event) => updateEntity(attachment, event.target.value)}
                    >
                      <option value="">{t(language, 'media.sectionOnly')}</option>
                      {sectionEntityOptions.map((option) => (
                        <option value={option.value} key={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <div className="row between">
                    <span className="attachment-meta">
                      {attachment.width}×{attachment.height} · {Math.round(attachment.bytes / 1024)} KB
                    </span>
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => void remove(attachment)}
                    >
                      <Icon name="trash" size={13} /> {t(language, 'app.remove')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function LogoUploader() {
  const logoImageId = useWorkspace((state) => state.settings.logoImageId);
  const language = useWorkspace((state) => state.settings.language);
  const attachments = useWorkspace((state) => state.attachments);
  const setLogo = useWorkspace((state) => state.setLogo);
  const removeAttachment = useWorkspace((state) => state.removeAttachment);
  const showToast = useUi((state) => state.showToast);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const urls = useAttachmentUrls(logoImageId ? [logoImageId] : []);
  const logo = logoImageId ? urls.get(logoImageId) : null;
  const logoMeta = attachments.find((attachment) => attachment.id === logoImageId);

  async function upload(file: File) {
    setBusy(true);
    try {
      const attachment = await uploadImageAttachment(file, {
        section: 'branding',
        kind: 'logo',
        caption: t(language, 'setup.branding.logo'),
        alt: t(language, 'setup.branding.logo'),
        language,
      });
      const oldId = logoImageId;
      setLogo(attachment);
      if (oldId) {
        removeAttachment(oldId);
        await deleteImageBlob(oldId);
      }
      showToast(t(language, 'setup.branding.logoUploaded'), 'success');
    } catch {
      showToast(t(language, 'setup.branding.logoError'), 'danger');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function remove() {
    if (!logoMeta) return;
    removeAttachment(logoMeta.id);
    await deleteImageBlob(logoMeta.id);
  }

  return (
    <div className="field">
      <label>{t(language, 'setup.branding.logo')}</label>
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div
          style={{
            alignItems: 'center',
            background: 'var(--bg-soft)',
            border: '1px dashed var(--line-strong)',
            borderRadius: 10,
            display: 'flex',
            height: 76,
            justifyContent: 'center',
            minWidth: 150,
            overflow: 'hidden',
            padding: 8,
          }}
        >
          {logo ? (
            <img
              src={logo}
              alt={t(language, 'setup.branding.logoPreview')}
              style={{ maxHeight: 60, maxWidth: 190, objectFit: 'contain' }}
            />
          ) : (
            <span className="tiny dim">{t(language, 'report.noLogo')}</span>
          )}
        </div>
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Icon name="upload" size={15} />
            {busy
              ? t(language, 'media.optimising')
              : logo
                ? t(language, 'setup.branding.replaceLogo')
                : t(language, 'setup.branding.uploadLogo')}
          </button>
          {logoMeta ? (
            <button type="button" className="btn danger" onClick={() => void remove()}>
              <Icon name="trash" size={14} /> {t(language, 'app.remove')}
            </button>
          ) : null}
        </div>
      </div>
      <p className="field-hint">{t(language, 'setup.branding.logoHint')}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
    </div>
  );
}
