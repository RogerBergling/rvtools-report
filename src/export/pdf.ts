import type { ReportAssets, ImageAsset } from '../report/assets';
import type { ReportBlock, ReportDocument } from '../report/types';
import { t } from '../lib/i18n';
import { formatDate, sanitizeFilename } from '../lib/format';
import { wrapCodeLines } from '../report/code';

const CONTENT_WIDTH = 523;

type PdfNode = Record<string, unknown>;

function imageNode(
  asset: ImageAsset | undefined,
  key: string,
  maxWidth: number,
  maxHeight: number,
  language: ReportDocument['meta']['language'],
): PdfNode {
  if (!asset) {
    return { text: t(language, 'report.imageUnavailable'), fontSize: 7, italics: true, color: '#94a3b8' };
  }
  const ratio = asset.height / Math.max(1, asset.width);
  let width = maxWidth;
  let height = width * ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height / Math.max(0.01, ratio);
  }
  return { image: key, width, height };
}

function tableNode(block: Extract<ReportBlock, { type: 'table' }>): PdfNode {
  const fontSizes = block.compact ? 6.6 : 7.3;
  const header = block.columns.map((column) => ({
    text: column.label,
    bold: true,
    fontSize: 6.2,
    color: '#334155',
    alignment: column.align ?? 'left',
  }));
  const body = [
    header,
    ...block.rows.map((row, rowIndex) =>
      row.map((cell, cellIndex) => ({
        text: String(cell ?? ''),
        fontSize: fontSizes,
        alignment: block.columns[cellIndex]?.align ?? 'left',
        fillColor: rowIndex % 2 === 1 ? '#fbfdff' : undefined,
      })),
    ),
  ];
  if (block.rows.length === 0) {
    body.push([
      {
        text: block.emptyText ?? '—',
        colSpan: Math.max(1, block.columns.length),
        fontSize: fontSizes,
        color: '#64748b',
        alignment: 'center',
        margin: [0, 6, 0, 6],
      },
      ...Array(Math.max(0, block.columns.length - 1)).fill({}),
    ]);
  }
  const widths = block.columns.map((column) =>
    column.width ? Math.max(40, (CONTENT_WIDTH * column.width) / 100) : '*',
  );
  const nodes: PdfNode[] = [
    {
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths,
        body,
      },
      layout: {
        hLineWidth: (lineIndex: number) => (lineIndex === 0 || lineIndex === 1 ? 0.7 : 0.3),
        vLineWidth: () => 0,
        hLineColor: () => '#e2e8f0',
        paddingLeft: () => 4,
        paddingRight: () => 4,
        paddingTop: () => 3,
        paddingBottom: () => 3,
      },
    },
  ];
  if (block.caption) {
    nodes.push({
      text: block.caption,
      fontSize: 6.8,
      color: '#64748b',
      margin: [0, 3, 0, 10],
    });
  }
  return { stack: nodes, margin: [0, 3, 0, 8] };
}

function kpiNode(items: Array<{ label: string; value: string; detail?: string }>): PdfNode {
  const rows: PdfNode[][] = [];
  for (let index = 0; index < items.length; index += 4) {
    const chunk = items.slice(index, index + 4);
    rows.push(
      chunk.map((item) => ({
        stack: [
          { text: item.label, fontSize: 6, color: '#64748b', bold: true, characterSpacing: 0.5 },
          { text: item.value, fontSize: 14, bold: true, color: '#0f172a', margin: [0, 1, 0, 0] },
          ...(item.detail
            ? [{ text: item.detail, fontSize: 6.2, color: '#64748b' }]
            : []),
        ],
        fillColor: '#f8fafc',
        margin: [6, 5, 6, 5],
      })),
    );
    while (rows[rows.length - 1].length < 4) rows[rows.length - 1].push({ text: '' });
  }
  return {
    table: { widths: ['*', '*', '*', '*'], body: rows },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => '#e2e8f0',
      vLineColor: () => '#e2e8f0',
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
    margin: [0, 4, 0, 10],
  };
}

function calloutNode(
  block: Extract<ReportBlock, { type: 'callout' }>,
): PdfNode {
  const colors: Record<string, { fill: string; line: string }> = {
    info: { fill: '#f0f9ff', line: '#0284c7' },
    success: { fill: '#f0fdf4', line: '#059669' },
    warning: { fill: '#fffbeb', line: '#d97706' },
    danger: { fill: '#fef2f2', line: '#dc2626' },
  };
  const color = colors[block.tone] ?? colors.info;
  return {
    table: {
      widths: ['*'],
      body: [
        [
          {
            stack: [
              ...(block.title ? [{ text: block.title, bold: true, fontSize: 8, margin: [0, 0, 0, 2] }] : []),
              { text: block.text, fontSize: 7.5 },
            ],
            fillColor: color.fill,
            margin: [7, 5, 7, 5],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: (index: number) => (index === 1 ? 2 : 0),
      vLineColor: () => color.line,
    },
    margin: [0, 4, 0, 9],
  };
}

function blocksToPdf(
  blocks: ReportBlock[],
  assets: ReportAssets,
  language: ReportDocument['meta']['language'],
): PdfNode[] {
  const nodes: PdfNode[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph': {
        const paragraphs = block.text.split(/\n{2,}/).filter((paragraph) => paragraph.trim());
        for (const paragraph of paragraphs) {
          nodes.push({
            text: [
              ...(block.label ? [{ text: `${block.label}: `, bold: true }] : []),
              { text: paragraph.replace(/\n/g, ' ') },
            ],
            fontSize: block.muted ? 8 : 9.2,
            color: block.muted ? '#64748b' : '#334155',
            lineHeight: 1.35,
            margin: [0, 0, 0, 5],
          });
        }
        break;
      }
      case 'bullets':
        nodes.push({
          ul: block.items.map((item) => ({ text: item, fontSize: 9, margin: [0, 1, 0, 1] })),
          margin: [0, 2, 0, 8],
        });
        break;
      case 'callout':
        nodes.push(calloutNode(block));
        break;
      case 'kpis':
        nodes.push(kpiNode(block.items));
        break;
      case 'table':
        nodes.push(tableNode(block));
        break;
      case 'images': {
        const items = block.items;
        for (let index = 0; index < items.length; index += 2) {
          const chunk = items.slice(index, index + 2);
          nodes.push({
            columns: chunk.map((item) => {
              const asset = assets.images.get(item.attachmentId);
              const key = `image-${item.attachmentId}`;
              return {
                width: '*',
                stack: [
                  imageNode(asset, key, 245, 260, language),
                  { text: item.caption, fontSize: 6.8, color: '#64748b', margin: [0, 3, 0, 0] },
                  ...(item.notes
                    ? [{ text: item.notes, fontSize: 7, color: '#334155', margin: [0, 2, 0, 0] }]
                    : []),
                ],
                margin: [0, 0, 7, 8],
              };
            }),
            columnGap: 8,
            margin: [0, 3, 0, 5],
          });
        }
        break;
      }
      case 'diagram': {
        const asset = assets.diagrams.get(block.diagram.id);
        nodes.push({
          stack: [
            imageNode(asset, `diagram-${block.diagram.id}`, CONTENT_WIDTH, 590, language),
            ...(block.caption
              ? [{ text: block.caption, fontSize: 6.8, color: '#64748b', margin: [0, 4, 0, 0] }]
              : []),
          ],
          margin: [0, 4, 0, 10],
        });
        break;
      }
      case 'subheading':
        nodes.push({
          text: block.text,
          fontSize: 11.5,
          bold: true,
          color: '#0f172a',
          margin: [0, 11, 0, 4],
        });
        break;
      case 'code': {
        const codeLines = wrapCodeLines(block.code, 118);
        nodes.push({
          text: t(language, `runbook.lang.${block.language}`).toUpperCase(),
          fontSize: 6.5,
          bold: true,
          color: '#64748b',
          margin: [6, 6, 6, 2],
        });
        codeLines.forEach((line, index) => {
          nodes.push({
            text: line || ' ',
            fontSize: 6.9,
            color: '#334155',
            background: '#f8fafc',
            preserveLeadingSpaces: true,
            lineHeight: 1.2,
            margin: [6, 0, 6, index === codeLines.length - 1 ? 6 : 0],
          });
        });
        nodes.push({ text: '', margin: [0, 4, 0, 0] });
        break;
      }
      case 'pageBreak':
        nodes.push({ text: '', pageBreak: 'before' });
        break;
      default:
        break;
    }
  }
  return nodes;
}

export async function buildPdfBlob(
  report: ReportDocument,
  assets: ReportAssets,
): Promise<Blob> {
  const pdfMakeModule = await import('pdfmake/build/pdfmake');
  const pdfMake = (pdfMakeModule as unknown as { default?: typeof pdfMakeModule }).default ?? pdfMakeModule;
  const fontsModule = await import('pdfmake/build/vfs_fonts');
  const fonts =
    (fontsModule as unknown as { default?: Record<string, string> }).default ??
    (fontsModule as unknown as { vfs?: Record<string, string> }).vfs ??
    fontsModule;
  (pdfMake as unknown as { vfs: Record<string, string> }).vfs = fonts as Record<string, string>;

  const language = report.meta.language;
  const images: Record<string, string> = {};
  for (const [id, asset] of assets.images) images[`image-${id}`] = asset.dataUrl;
  for (const [id, asset] of assets.diagrams) images[`diagram-${id}`] = asset.dataUrl;
  if (report.meta.logoAttachmentId) {
    const logo = assets.images.get(report.meta.logoAttachmentId);
    if (logo) images['report-logo'] = logo.dataUrl;
  }

  const accent = report.meta.accentColor;
  const content: PdfNode[] = [];
  const coverSection = report.sections.find((section) => section.id === 'cover');
  if (coverSection) {
    const coverKpis = coverSection.blocks.find((block) => block.type === 'kpis');
    const logo = report.meta.logoAttachmentId ? assets.images.get(report.meta.logoAttachmentId) : null;
    content.push({
      columns: [
        logo ? imageNode(logo, 'report-logo', 180, 62, language) : { text: '' },
        {
          text: report.meta.classification,
          alignment: 'right',
          color: '#b91c1c',
          fontSize: 7,
          bold: true,
        },
      ],
      margin: [0, 4, 0, 0],
    });
    content.push({
      text: t(language, 'report.environment').toLocaleUpperCase(language === 'sv' ? 'sv-SE' : 'en-GB'),
      color: accent,
      fontSize: 7.5,
      bold: true,
      characterSpacing: 1.2,
      margin: [0, 54, 0, 10],
    });
    content.push({
      text: report.meta.title,
      fontSize: 30,
      bold: true,
      lineHeight: 1.05,
      color: '#0f172a',
      margin: [0, 0, 0, 10],
    });
    if (report.meta.subtitle) {
      content.push({
        text: report.meta.subtitle,
        fontSize: 11,
        color: '#475569',
        lineHeight: 1.35,
        margin: [0, 0, 0, 22],
      });
    }
    content.push({
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineWidth: 0.7, lineColor: '#e2e8f0' }],
      margin: [0, 8, 0, 14],
    });
    content.push({
      text: report.meta.customer,
      fontSize: 16,
      bold: true,
      color: '#0f172a',
      margin: [0, 0, 0, 14],
    });
    content.push({
      columns: [
        {
          stack: [
            { text: t(language, 'report.preparedBy'), fontSize: 6.5, color: '#64748b', bold: true },
            { text: report.meta.preparedBy, fontSize: 8.5, color: '#0f172a' },
          ],
        },
        {
          stack: [
            { text: t(language, 'report.reportDate'), fontSize: 6.5, color: '#64748b', bold: true },
            { text: formatDate(report.meta.reportDate, language), fontSize: 8.5, color: '#0f172a' },
          ],
        },
        {
          stack: [
            { text: t(language, 'report.version'), fontSize: 6.5, color: '#64748b', bold: true },
            { text: report.meta.version, fontSize: 8.5, color: '#0f172a' },
          ],
        },
      ],
      columnGap: 30,
      margin: [0, 0, 0, 40],
    });
    if (coverKpis && coverKpis.type === 'kpis') {
      content.push(kpiNode(coverKpis.items));
    }
    content.push({ text: '', pageBreak: 'after' });
  }

  content.push({
    text: t(language, 'preview.contents'),
    fontSize: 20,
    bold: true,
    margin: [0, 0, 0, 12],
    tocItem: false,
  });
  content.push({
    toc: {
      title: { text: '', fontSize: 1 },
      textStyle: { fontSize: 9.5, color: '#334155' },
      numberStyle: { fontSize: 9.5, color: accent, bold: true },
      margin: [0, 0, 0, 4],
    },
    pageBreak: 'after',
  });

  const numberedSections = report.sections.filter((section) => section.id !== 'cover');
  numberedSections.forEach((section, index) => {
    content.push({
      text: `${String(index + 1).padStart(2, '0')} · ${section.title}`,
      fontSize: 21,
      bold: true,
      color: '#0f172a',
      tocItem: true,
      tocMargin: [0, 0, 0, 5],
      pageBreak: index === 0 ? undefined : 'before',
      margin: [0, 0, 0, 10],
    });
    content.push({
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineWidth: 0.8, lineColor: accent }],
      margin: [0, 0, 0, 9],
    });
    content.push(...blocksToPdf(section.blocks, assets, language));
  });

  const definition = {
    pageSize: 'A4',
    pageMargins: [36, 46, 36, 44],
    info: {
      title: report.meta.title,
      author: report.meta.preparedBy,
      subject: report.meta.subtitle,
      keywords: `vSphere, ${report.meta.customer}`,
      creator: report.meta.preparedBy,
    },
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9.2,
      color: '#334155',
      lineHeight: 1.3,
    },
    background: (currentPage: number) =>
      currentPage === 1
        ? {
            canvas: [
              { type: 'rect', x: 0, y: 0, w: 595, h: 7, color: accent },
              {
                type: 'rect',
                x: 36,
                y: 760,
                w: 523,
                h: 0.5,
                color: '#e2e8f0',
              },
            ],
          }
        : {
            canvas: [{ type: 'rect', x: 0, y: 0, w: 595, h: 2, color: accent }],
          },
    header: (currentPage: number) =>
      currentPage <= 1
        ? undefined
        : {
            columns: [
              { text: report.meta.title, fontSize: 6.5, color: '#94a3b8' },
              {
                text: report.meta.classification,
                fontSize: 6.5,
                color: '#94a3b8',
                alignment: 'right',
              },
            ],
            margin: [36, 18, 36, 0],
          },
    footer: (currentPage: number, pageCount: number) =>
      currentPage <= 1
        ? undefined
        : {
            columns: [
              {
                text: report.meta.title,
                fontSize: 6.2,
                color: '#94a3b8',
              },
              {
                text: `${t(language, 'preview.page', { page: currentPage, total: pageCount })}`,
                fontSize: 6.2,
                color: '#94a3b8',
                alignment: 'right',
              },
            ],
            margin: [36, 0, 36, 18],
          },
    images,
    content,
  };

  const pdf = (pdfMake as unknown as {
    createPdf: (definition: unknown) => {
      getBlob: (callback: (blob: Blob) => void) => void;
    };
  }).createPdf(definition);
  return new Promise<Blob>((resolve, reject) => {
    try {
      pdf.getBlob((blob) => resolve(blob));
    } catch (error) {
      reject(error);
    }
  });
}

export function pdfFilename(report: ReportDocument): string {
  const customer = sanitizeFilename(report.meta.customer || report.meta.title);
  const date = report.meta.reportDate || new Date().toISOString().slice(0, 10);
  return `${customer}-${date}-report.pdf`;
}
