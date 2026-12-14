import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { newRunbook, RUNBOOK_LANGUAGES } from '../domain/runbooks';
import { t } from '../lib/i18n';
import { Icon } from '../components/Icon';
import { EmptyState, PageHeader, Toggle } from '../components/ui';

export function RunbooksPage() {
  const runbooks = useWorkspace((state) => state.runbooks);
  const language = useWorkspace((state) => state.settings.language);
  const addRunbook = useWorkspace((state) => state.addRunbook);
  const updateRunbook = useWorkspace((state) => state.updateRunbook);
  const removeRunbook = useWorkspace((state) => state.removeRunbook);
  const moveRunbook = useWorkspace((state) => state.moveRunbook);
  const setPage = useUi((state) => state.setPage);

  function addBlock() {
    addRunbook(newRunbook({ title: t(language, 'runbooks.defaultTitle') }));
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(language, 'runbooks.eyebrow')}
        title={t(language, 'runbooks.title')}
        subtitle={t(language, 'runbooks.subtitle')}
        actions={
          <>
            <button type="button" className="btn" onClick={() => setPage('veeam')}>
              <Icon name="veeam" size={16} /> {t(language, 'nav.veeam')}
            </button>
            <button type="button" className="btn primary" onClick={() => setPage('preview')}>
              <Icon name="eye" size={16} /> {t(language, 'app.preview')}
            </button>
          </>
        }
      />

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="row between">
          <div>
            <strong className="small">{t(language, 'runbooks.sectionHint')}</strong>
            <div className="tiny dim" style={{ marginTop: 4 }}>
              {t(language, 'runbooks.codeHint')}
            </div>
          </div>
          <button type="button" className="btn primary" onClick={addBlock}>
            <Icon name="plus" size={15} /> {t(language, 'runbooks.add')}
          </button>
        </div>
      </div>

      {runbooks.length === 0 ? (
        <EmptyState
          icon={<Icon name="code" size={24} />}
          title={t(language, 'runbooks.emptyTitle')}
          description={t(language, 'runbooks.emptyBody')}
          action={
            <button type="button" className="btn primary" onClick={addBlock}>
              <Icon name="plus" size={16} /> {t(language, 'runbooks.addScript')}
            </button>
          }
        />
      ) : (
        runbooks.map((entry, index) => {
          const lineCount = entry.code ? entry.code.replace(/\r\n?/g, '\n').split('\n').length : 0;
          return (
            <article className="runbook-card" key={entry.id}>
              <div className="runbook-head">
                <div className="row" style={{ gap: 10, flex: 1 }}>
                  <span className="job-index">{String(index + 1).padStart(2, '0')}</span>
                  <input
                    className="input runbook-title-input"
                    value={entry.title}
                    aria-label={t(language, 'runbooks.titleLabel')}
                    placeholder={t(language, 'runbooks.titlePlaceholder')}
                    onChange={(event) => updateRunbook(entry.id, { title: event.target.value })}
                  />
                </div>
                <div className="row">
                  <Toggle
                    checked={entry.include}
                    onChange={(checked) => updateRunbook(entry.id, { include: checked })}
                    label={t(language, 'runbooks.include')}
                  />
                  <button
                    type="button"
                    className="btn small icon ghost"
                    onClick={() => moveRunbook(entry.id, -1)}
                    disabled={index === 0}
                    aria-label={t(language, 'runbooks.moveUp')}
                  >
                    <Icon name="arrowUp" size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn small icon ghost"
                    onClick={() => moveRunbook(entry.id, 1)}
                    disabled={index === runbooks.length - 1}
                    aria-label={t(language, 'runbooks.moveDown')}
                  >
                    <Icon name="arrowDown" size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn small icon danger"
                    onClick={() => {
                      if (window.confirm(t(language, 'runbooks.deleteConfirm'))) {
                        removeRunbook(entry.id);
                      }
                    }}
                    aria-label={t(language, 'app.delete')}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
              <div className="runbook-body">
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor={`runbook-language-${entry.id}`}>
                      {t(language, 'runbooks.language')}
                    </label>
                    <select
                      id={`runbook-language-${entry.id}`}
                      className="select"
                      value={entry.language}
                      onChange={(event) =>
                        updateRunbook(entry.id, {
                          language: event.target.value as typeof entry.language,
                        })
                      }
                    >
                      {RUNBOOK_LANGUAGES.map((option) => (
                        <option value={option.value} key={option.value}>
                          {t(language, `runbook.lang.${option.value}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`runbook-description-${entry.id}`}>
                      {t(language, 'runbooks.description')}
                    </label>
                    <input
                      id={`runbook-description-${entry.id}`}
                      className="input"
                      value={entry.description}
                      placeholder={t(language, 'runbooks.descriptionPlaceholder')}
                      onChange={(event) =>
                        updateRunbook(entry.id, { description: event.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="field">
                  <div className="row between">
                    <label htmlFor={`runbook-code-${entry.id}`}>
                      {t(language, 'runbooks.code')}
                    </label>
                    <span className="tiny dim mono">
                      {t(language, 'runbooks.lines', { count: lineCount })} ·{' '}
                      {t(language, 'runbooks.characters', { count: entry.code.length })}
                    </span>
                  </div>
                  <textarea
                    id={`runbook-code-${entry.id}`}
                    className="textarea code-editor"
                    wrap="off"
                    spellCheck={false}
                    value={entry.code}
                    placeholder={t(language, 'runbooks.codePlaceholder')}
                    onChange={(event) => updateRunbook(entry.id, { code: event.target.value })}
                  />
                </div>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
