import type { CSSProperties } from 'react';
import type { Language } from '../domain/types';
import { diagramToSvg } from '../diagrams';
import { formatDate } from '../lib/format';
import { t } from '../lib/i18n';
import type { ReportBlock, ReportDocument, ReportSection } from './types';
import './report.css';

interface ReportPreviewProps {
  document: ReportDocument;
  images: Map<string, string>;
}

function SectionHeading({
  section,
  number,
  language,
}: {
  section: ReportSection;
  number: number;
  language: Language;
}) {
  if (section.id === 'cover') return null;
  return (
    <header className="report-section-heading">
      <div className="report-eyebrow">
        {String(number).padStart(2, '0')} · {t(language, 'report.sectionEyebrow')}
      </div>
      <h2>{section.title}</h2>
    </header>
  );
}

function ParagraphBlock({ block }: { block: Extract<ReportBlock, { type: 'paragraph' }> }) {
  const paragraphs = block.text.split(/\n{2,}/).filter((paragraph) => paragraph.trim());
  if (paragraphs.length === 0) return null;
  return (
    <div className={`report-paragraph${block.muted ? ' muted' : ''}`}>
      {paragraphs.map((paragraph, index) => (
        <p key={`${paragraph.slice(0, 20)}-${index}`}>
          {block.label ? <strong>{block.label}: </strong> : null}
          {paragraph.split('\n').map((line, lineIndex) => (
            <span key={lineIndex}>
              {lineIndex > 0 ? <br /> : null}
              {line}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

function Blocks({
  blocks,
  images,
  language,
}: {
  blocks: ReportBlock[];
  images: Map<string, string>;
  language: Language;
}) {
  return (
    <>
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;
        switch (block.type) {
          case 'paragraph':
            return <ParagraphBlock key={key} block={block} />;
          case 'bullets':
            return (
              <ul className="report-bullets" key={key}>
                {block.items.map((item, itemIndex) => (
                  <li key={`${item.slice(0, 24)}-${itemIndex}`}>{item}</li>
                ))}
              </ul>
            );
          case 'callout':
            return (
              <div className={`report-callout ${block.tone}`} key={key}>
                {block.title ? <strong>{block.title}</strong> : null}
                <p>{block.text}</p>
              </div>
            );
          case 'kpis':
            return (
              <div className="report-kpis" key={key}>
                {block.items.map((item, itemIndex) => (
                  <div className="report-kpi" key={`${item.label}-${itemIndex}`}>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                    {item.detail ? <small>{item.detail}</small> : null}
                  </div>
                ))}
              </div>
            );
          case 'table':
            return (
              <figure className="report-table-wrap" key={key}>
                <table className={`report-table${block.compact ? ' compact' : ''}`}>
                  {block.columns.length > 0 ? (
                    <colgroup>
                      {block.columns.map((column) => (
                        <col
                          key={column.key}
                          style={column.width ? { width: `${column.width}%` } : undefined}
                        />
                      ))}
                    </colgroup>
                  ) : null}
                  <thead>
                    <tr>
                      {block.columns.map((column) => (
                        <th key={column.key} style={{ textAlign: column.align ?? 'left' }}>
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.length === 0 ? (
                      <tr>
                        <td colSpan={Math.max(1, block.columns.length)} className="report-empty-cell">
                          {block.emptyText ?? '—'}
                        </td>
                      </tr>
                    ) : (
                      block.rows.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) => (
                            <td
                              key={cellIndex}
                              style={{ textAlign: block.columns[cellIndex]?.align ?? 'left' }}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                {block.caption ? <figcaption>{block.caption}</figcaption> : null}
              </figure>
            );
          case 'images':
            return (
              <div className="report-screenshots" key={key}>
                {block.items.map((item) => (
                  <figure key={item.attachmentId}>
                    {images.get(item.attachmentId) ? (
                      <img src={images.get(item.attachmentId)} alt={item.alt} loading="lazy" />
                    ) : (
                      <div className="report-image-missing">{t(language, 'report.imageUnavailable')}</div>
                    )}
                    <figcaption>{item.caption}</figcaption>
                    {item.notes ? <p className="report-image-note">{item.notes}</p> : null}
                  </figure>
                ))}
              </div>
            );
          case 'diagram':
            return (
              <figure className="report-diagram" key={key}>
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(diagramToSvg(block.diagram))}`}
                  alt={block.title}
                />
                {block.caption ? <figcaption>{block.caption}</figcaption> : null}
              </figure>
            );
          case 'subheading':
            return (
              <h3 className="report-subheading" key={key}>
                {block.text}
              </h3>
            );
          case 'code':
            return (
              <figure className="report-code" key={key}>
                <div className="report-code-head">
                  <span>{t(language, `runbook.lang.${block.language}`)}</span>
                </div>
                <pre>
                  <code>{block.code}</code>
                </pre>
              </figure>
            );
          case 'pageBreak':
            return <div className="report-page-break" key={key} aria-hidden="true" />;
          default:
            return null;
        }
      })}
    </>
  );
}

function Cover({
  document,
  images,
}: {
  document: ReportDocument;
  images: Map<string, string>;
}) {
  const meta = document.meta;
  const logo = meta.logoAttachmentId ? images.get(meta.logoAttachmentId) : null;
  const coverSection = document.sections.find((section) => section.id === 'cover');
  const kpis = coverSection?.blocks.find((block) => block.type === 'kpis');
  return (
    <section
      className="report-cover"
      style={{ '--report-accent': meta.accentColor } as CSSProperties}
    >
      <div className="report-cover-band" />
      <div className="report-cover-top">
        {logo ? (
          <img src={logo} alt={meta.customer} className="report-cover-logo" />
        ) : (
          <span aria-hidden="true" />
        )}
        <span className="report-classification">{meta.classification}</span>
      </div>
      <div className="report-cover-main">
        <p className="report-cover-kicker">{t(meta.language, 'report.environment')}</p>
        <h1>{meta.title}</h1>
        {meta.subtitle ? <p className="report-cover-subtitle">{meta.subtitle}</p> : null}
        <div className="report-cover-customer">{meta.customer}</div>
        <div className="report-cover-meta">
          <div>
            <span>{t(meta.language, 'report.preparedBy')}</span>
            <strong>{meta.preparedBy}</strong>
          </div>
          <div>
            <span>{t(meta.language, 'report.reportDate')}</span>
            <strong>{formatDate(meta.reportDate, meta.language)}</strong>
          </div>
          <div>
            <span>{t(meta.language, 'report.version')}</span>
            <strong>{meta.version}</strong>
          </div>
        </div>
      </div>
      {kpis && kpis.type === 'kpis' ? (
        <div className="report-cover-kpis">
          {kpis.items.map((item) => (
            <div key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Contents({ document }: { document: ReportDocument }) {
  const language = document.meta.language;
  const sections = document.sections.filter((section) => section.id !== 'cover');
  return (
    <section className="report-section report-contents page-break">
      <header className="report-section-heading">
        <div className="report-eyebrow">{t(language, 'preview.contents')}</div>
        <h2>{t(language, 'preview.contents')}</h2>
      </header>
      <ol>
        {sections.map((section, index) => (
          <li key={section.id}>
            <span className="report-toc-number">{String(index + 1).padStart(2, '0')}</span>
            <span>{section.title}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ReportPreview({ document, images }: ReportPreviewProps) {
  const meta = document.meta;
  const numberedSections = document.sections.filter((section) => section.id !== 'cover');
  return (
    <div
      className="report-document"
      data-report-root
      style={{ '--report-accent': meta.accentColor } as CSSProperties}
    >
      {document.sections.some((section) => section.id === 'cover') ? (
        <Cover document={document} images={images} />
      ) : null}
      <Contents document={document} />
      {numberedSections.map((section) => {
        const number = numberedSections.findIndex((item) => item.id === section.id) + 1;
        return (
          <section
            className={`report-section report-section-${section.id}${section.startOnNewPage ? ' page-break' : ''}`}
            key={section.id}
          >
            <SectionHeading section={section} number={number} language={meta.language} />
            <Blocks blocks={section.blocks} images={images} language={meta.language} />
          </section>
        );
      })}
    </div>
  );
}
