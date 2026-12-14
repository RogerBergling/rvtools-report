import { useRef, useState } from 'react';
import type { AttachmentMeta, ReportSectionId } from '../domain/types';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { deleteImageBlob } from '../lib/db';
import { uploadImageAttachment } from '../lib/upload';
import { t } from '../lib/i18n';
import { useAttachmentUrls } from '../hooks/useAttachmentUrls';
import { Icon } from './Icon';

export function ScreenshotUploader({
  section,
  entityType,
  entityId,
  label,
}: {
  section: ReportSectionId;
  entityType?: AttachmentMeta['entityType'];
  entityId?: string;
  label: string;
}) {
  const attachments = useWorkspace((state) => state.attachments);
  const addAttachment = useWorkspace((state) => state.addAttachment);
  const updateAttachment = useWorkspace((state) => state.updateAttachment);
  const removeAttachment = useWorkspace((state) => state.removeAttachment);
  const language = useWorkspace((state) => state.settings.language);
  const showToast = useUi((state) => state.showToast);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const relevant = attachments.filter(
    (attachment) =>
      attachment.kind === 'screenshot' &&
      attachment.section === section &&
      attachment.entityType === entityType &&
      attachment.entityId === entityId,
  );
  const urls = useAttachmentUrls(relevant.map((attachment) => attachment.id));

  async function ingest(files: FileList | File[]) {
    if (busy) return;
    setBusy(true);
    let added = 0;
    try {
      for (const file of Array.from(files)) {
        try {
          const attachment = await uploadImageAttachment(file, {
            section,
            entityType,
            entityId,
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
    removeAttachment(attachment.id);
    await deleteImageBlob(attachment.id);
  }

  return (
    <div className="entity-side">
      <div className="row between">
        <span className="field-label">{label}</span>
        <button
          type="button"
          className="btn small"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <Icon name="plus" size={14} />
          {busy ? t(language, 'app.processing') : t(language, 'setup.media.add')}
        </button>
      </div>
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
      {relevant.length === 0 ? (
        <div
          className={`upload-strip${dragging ? ' dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (event.dataTransfer.files.length > 0) void ingest(event.dataTransfer.files);
          }}
        >
          <span className="muted small">{t(language, 'media.dropTitle')}</span>
          <span className="tiny dim">PNG · JPEG · WebP</span>
        </div>
      ) : (
        <>
          <div className="screenshot-list">
            {relevant.map((attachment) => (
              <div className="screenshot-thumb" key={attachment.id}>
                {urls.get(attachment.id) ? (
                  <img src={urls.get(attachment.id)} alt={attachment.alt} loading="lazy" />
                ) : (
                  <div className="report-image-missing">{t(language, 'app.loading')}</div>
                )}
                <input
                  className="input"
                  value={attachment.caption}
                  aria-label={t(language, 'media.captionPlaceholder')}
                  placeholder={t(language, 'media.captionPlaceholder')}
                  onChange={(event) =>
                    updateAttachment(attachment.id, { caption: event.target.value })
                  }
                />
                <textarea
                  className="textarea"
                  value={attachment.notes ?? ''}
                  aria-label={t(language, 'media.notesLabel')}
                  placeholder={t(language, 'media.notesPlaceholder')}
                  onChange={(event) =>
                    updateAttachment(attachment.id, { notes: event.target.value })
                  }
                />
                <div className="row between">
                  <span className="attachment-meta">{attachment.width}×{attachment.height}</span>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => void remove(attachment)}
                    aria-label={`${t(language, 'app.remove')} ${attachment.caption}`}
                  >
                    <Icon name="trash" size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn small ghost"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Icon name="upload" size={14} />
            {t(language, 'setup.media.add')}
          </button>
        </>
      )}
    </div>
  );
}
