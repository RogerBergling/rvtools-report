import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  PageNumber,
  Packer,
  SectionType,
  TabStopType,
  LeaderType,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableOfContents,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type FileChild,
  type ISectionOptions,
} from 'docx';
import type { ReportAssets } from '../report/assets';
import type { ReportBlock, ReportDocument } from '../report/types';
import { t } from '../lib/i18n';
import { formatDate, sanitizeFilename } from '../lib/format';
import { wrapCodeLines } from '../report/code';
import { dataUrlToUint8Array } from '../lib/download';

const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;
const MARGIN = 1134;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const TABLE_WIDTH = 100;

const COLORS = {
  ink: '0F172A',
  body: '334155',
  muted: '64748B',
  line: 'E2E8F0',
  soft: 'F8FAFC',
  header: 'F1F5F9',
  white: 'FFFFFF',
};

function plain(hex: string): string {
  return hex.replace('#', '').toUpperCase();
}

function cellBorder(color = COLORS.line, size = 1) {
  return { style: BorderStyle.SINGLE, size, color };
}

function tableBorders() {
  return {
    top: cellBorder(),
    bottom: cellBorder(),
    left: cellBorder(),
    right: cellBorder(),
    insideHorizontal: cellBorder(),
    insideVertical: cellBorder(),
  };
}

function textRun(text: string, options: { bold?: boolean; color?: string; size?: number; italics?: boolean } = {}) {
  return new TextRun({
    text,
    bold: options.bold,
    color: options.color ?? COLORS.body,
    size: options.size ?? 20,
    italics: options.italics,
    font: 'Calibri',
  });
}

function paragraph(
  text: string,
  options: {
    bold?: boolean;
    color?: string;
    size?: number;
    italics?: boolean;
    spacingAfter?: number;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
  } = {},
) {
  return new Paragraph({
    children: [textRun(text, options)],
    alignment: options.alignment,
    spacing: { after: options.spacingAfter ?? 90 },
  });
}

function heading(text: string, level: 1 | 2 | 3, pageBreakBefore = false, accent = '0F766E') {
  return new Paragraph({
    heading:
      level === 1
        ? HeadingLevel.HEADING_1
        : level === 2
          ? HeadingLevel.HEADING_2
          : HeadingLevel.HEADING_3,
    pageBreakBefore,
    spacing: { before: level === 1 ? 0 : 220, after: level === 1 ? 140 : 90 },
    children: [
      new TextRun({
        text,
        bold: true,
        color: level === 1 ? COLORS.ink : accent,
        size: level === 1 ? 38 : level === 2 ? 27 : 23,
        font: 'Calibri',
      }),
    ],
  });
}

function makeTable(
  columns: Array<{ label: string; align?: 'left' | 'right' | 'center'; width?: number }>,
  rows: string[][],
  options: {
    compact?: boolean;
    caption?: string;
    emptyText?: string;
    zebra?: boolean;
  },
): Array<Table | Paragraph> {
  const fontSize = options.compact ? 15 : 17;
  const widths = columns.map((column) =>
    column.width
      ? Math.max(600, Math.round((CONTENT_WIDTH * column.width) / 100))
      : Math.floor(CONTENT_WIDTH / Math.max(1, columns.length)),
  );
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: columns.map(
      (column) =>
        new TableCell({
          width: { size: widths[columns.indexOf(column)], type: WidthType.DXA },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.header },
          margins: { top: 80, bottom: 80, left: 90, right: 90 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: column.label,
                  bold: true,
                  size: 14,
                  color: '334155',
                  font: 'Calibri',
                }),
              ],
              alignment:
                column.align === 'right'
                  ? AlignmentType.RIGHT
                  : column.align === 'center'
                    ? AlignmentType.CENTER
                    : AlignmentType.LEFT,
            }),
          ],
        }),
    ),
  });
  const bodyRows: TableRow[] =
    rows.length > 0
      ? rows.map(
          (row, rowIndex) =>
            new TableRow({
              cantSplit: true,
              children: row.map(
                (cell, cellIndex) =>
                  new TableCell({
                    width: { size: widths[cellIndex] ?? widths[0], type: WidthType.DXA },
                    shading:
                      options.zebra !== false && rowIndex % 2 === 1
                        ? { type: ShadingType.CLEAR, color: 'auto', fill: 'FBFDFF' }
                        : undefined,
                    margins: { top: 60, bottom: 60, left: 90, right: 90 },
                    verticalAlign: VerticalAlign.TOP,
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: cell || '—',
                            size: fontSize,
                            color: COLORS.body,
                            font: 'Calibri',
                          }),
                        ],
                        alignment:
                          columns[cellIndex]?.align === 'right'
                            ? AlignmentType.RIGHT
                            : columns[cellIndex]?.align === 'center'
                              ? AlignmentType.CENTER
                              : AlignmentType.LEFT,
                      }),
                    ],
                  }),
              ),
            }),
        )
      : [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: Math.max(1, columns.length),
                margins: { top: 100, bottom: 100, left: 90, right: 90 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: options.emptyText ?? '—',
                        color: COLORS.muted,
                        size: fontSize,
                        font: 'Calibri',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ];
  const output: Array<Table | Paragraph> = [
    new Table({
      width: { size: TABLE_WIDTH, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: tableBorders(),
      rows: [headerRow, ...bodyRows],
    }),
  ];
  if (options.caption) {
    output.push(
      new Paragraph({
        spacing: { before: 60, after: 160 },
        children: [textRun(options.caption, { size: 15, color: COLORS.muted, italics: true })],
      }),
    );
  } else {
    output.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
  }
  return output;
}

function kpiTable(items: Array<{ label: string; value: string; detail?: string }>): Table {
  const rows: TableRow[] = [];
  for (let index = 0; index < items.length; index += 4) {
    const chunk = items.slice(index, index + 4);
    rows.push(
      new TableRow({
        cantSplit: true,
        children: Array.from({ length: 4 }, (_, cellIndex) => {
          const item = chunk[cellIndex];
          return new TableCell({
            width: { size: Math.floor(CONTENT_WIDTH / 4), type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.soft },
            margins: { top: 90, bottom: 90, left: 100, right: 100 },
            borders: {
              top: cellBorder(),
              bottom: cellBorder(),
              left: cellBorder(),
              right: cellBorder(),
            },
            children: item
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: item.label.toUpperCase(),
                        size: 12,
                        bold: true,
                        color: COLORS.muted,
                        font: 'Calibri',
                      }),
                    ],
                    spacing: { after: 30 },
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: item.value,
                        size: 26,
                        bold: true,
                        color: COLORS.ink,
                        font: 'Calibri',
                      }),
                    ],
                    spacing: { after: item.detail ? 20 : 0 },
                  }),
                  ...(item.detail
                    ? [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: item.detail,
                              size: 13,
                              color: COLORS.muted,
                              font: 'Calibri',
                            }),
                          ],
                        }),
                      ]
                    : []),
                ]
              : [new Paragraph({ children: [] })],
          });
        }),
      }),
    );
  }
  return new Table({
    width: { size: TABLE_WIDTH, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows,
  });
}

function imageRun(
  asset: { dataUrl: string; width: number; height: number } | undefined,
  maxWidth: number,
  maxHeight: number,
  alt: string,
  language: ReportDocument['meta']['language'],
): Paragraph {
  if (!asset) {
    return paragraph(t(language, 'report.imageUnavailable'), { italics: true, color: COLORS.muted, size: 15 });
  }
  const ratio = asset.height / Math.max(1, asset.width);
  let width = maxWidth;
  let height = width * ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height / Math.max(0.01, ratio);
  }
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 40 },
    children: [
      new ImageRun({
        type: 'png',
        data: dataUrlToUint8Array(asset.dataUrl),
        transformation: { width, height },
        altText: { title: alt, description: alt, name: alt },
      }),
    ],
  });
}

function calloutTable(
  tone: string,
  title: string | undefined,
  text: string,
): Table {
  const colors: Record<string, { fill: string; line: string }> = {
    info: { fill: 'F0F9FF', line: '0284C7' },
    success: { fill: 'F0FDF4', line: '059669' },
    warning: { fill: 'FFFBEB', line: 'D97706' },
    danger: { fill: 'FEF2F2', line: 'DC2626' },
  };
  const palette = colors[tone] ?? colors.info;
  return new Table({
    width: { size: TABLE_WIDTH, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: cellBorder(palette.line),
      bottom: cellBorder(palette.line),
      left: cellBorder(palette.line, 12),
      right: cellBorder(palette.line),
      insideHorizontal: cellBorder(palette.line),
      insideVertical: cellBorder(palette.line),
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: palette.fill },
            margins: { top: 100, bottom: 100, left: 140, right: 120 },
            children: [
              ...(title
                ? [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: title,
                          bold: true,
                          size: 17,
                          color: COLORS.ink,
                          font: 'Calibri',
                        }),
                      ],
                      spacing: { after: 40 },
                    }),
                  ]
                : []),
              new Paragraph({
                children: [textRun(text, { size: 17 })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function blocksToDocx(
  blocks: ReportBlock[],
  report: ReportDocument,
  assets: ReportAssets,
): FileChild[] {
  const language = report.meta.language;
  const accent = plain(report.meta.accentColor);
  const children: FileChild[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph': {
        const paragraphs = block.text.split(/\n{2,}/).filter((paragraphText) => paragraphText.trim());
        for (const paragraphText of paragraphs) {
          children.push(
            new Paragraph({
              spacing: { after: 100 },
              children: [
                ...(block.label
                  ? [
                      new TextRun({
                        text: `${block.label}: `,
                        bold: true,
                        size: 20,
                        color: COLORS.ink,
                        font: 'Calibri',
                      }),
                    ]
                  : []),
                new TextRun({
                  text: paragraphText.replace(/\n/g, ' '),
                  size: block.muted ? 17 : 20,
                  color: block.muted ? COLORS.muted : COLORS.body,
                  font: 'Calibri',
                  italics: block.muted,
                }),
              ],
            }),
          );
        }
        break;
      }
      case 'bullets':
        for (const item of block.items) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 40 },
              children: [textRun(item, { size: 19 })],
            }),
          );
        }
        break;
      case 'callout':
        children.push(calloutTable(block.tone, block.title, block.text));
        children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
        break;
      case 'kpis':
        children.push(kpiTable(block.items));
        children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
        break;
      case 'table':
        children.push(
          ...makeTable(block.columns, block.rows, {
            compact: block.compact,
            caption: block.caption,
            emptyText: block.emptyText,
          }),
        );
        break;
      case 'images': {
        for (let index = 0; index < block.items.length; index += 2) {
          const chunk = block.items.slice(index, index + 2);
          const cells = Array.from({ length: 2 }, (_, cellIndex) => {
            const item = chunk[cellIndex];
            if (!item) return new TableCell({ children: [new Paragraph({ children: [] })] });
            const asset = assets.images.get(item.attachmentId);
            return new TableCell({
              margins: { top: 40, bottom: 40, left: 40, right: 40 },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                bottom: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                left: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                right: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
              },
              children: [
                imageRun(asset, 270, 230, item.alt, language),
                new Paragraph({
                  spacing: { after: item.notes ? 30 : 80 },
                  children: [textRun(item.caption, { size: 14, color: COLORS.muted, italics: true })],
                }),
                ...(item.notes
                  ? [
                      new Paragraph({
                        spacing: { after: 80 },
                        children: [textRun(item.notes, { size: 15, color: COLORS.body })],
                      }),
                    ]
                  : []),
              ],
            });
          });
          children.push(
            new Table({
              width: { size: TABLE_WIDTH, type: WidthType.PERCENTAGE },
              layout: TableLayoutType.FIXED,
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                bottom: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                left: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                right: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                insideVertical: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
                insideHorizontal: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
              },
              rows: [new TableRow({ cantSplit: true, children: cells })],
            }),
          );
        }
        break;
      }
      case 'diagram': {
        children.push(
          imageRun(
            assets.diagrams.get(block.diagram.id),
            CONTENT_WIDTH / 15,
            560,
            block.title,
            language,
          ),
        );
        if (block.caption) {
          children.push(
            new Paragraph({
              spacing: { after: 160 },
              children: [textRun(block.caption, { size: 14, color: COLORS.muted, italics: true })],
            }),
          );
        } else {
          children.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
        }
        break;
      }
      case 'subheading':
        children.push(heading(block.text, 2, false, accent));
        break;
      case 'code': {
        const codeLines = wrapCodeLines(block.code, 112);
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 20 },
            children: [
              new TextRun({
                text: t(language, `runbook.lang.${block.language}`).toUpperCase(),
                bold: true,
                size: 13,
                color: COLORS.muted,
                font: 'Calibri',
              }),
            ],
          }),
        );
        for (const line of codeLines) {
          const display = line.replace(/^ +/, (spaces) => '\u00A0'.repeat(spaces.length)) || ' ';
          children.push(
            new Paragraph({
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.soft },
              spacing: { after: 0, line: 200 },
              indent: { left: 100, right: 100 },
              children: [
                new TextRun({
                  text: display,
                  font: 'Consolas',
                  size: 15,
                  color: COLORS.body,
                }),
              ],
            }),
          );
        }
        children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
        break;
      }
      case 'pageBreak':
        children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
        break;
      default:
        break;
    }
  }
  return children;
}

function coverChildren(report: ReportDocument, assets: ReportAssets): FileChild[] {
  const meta = report.meta;
  const language = meta.language;
  const accent = plain(meta.accentColor);
  const logo = meta.logoAttachmentId ? assets.images.get(meta.logoAttachmentId) : null;
  const coverSection = report.sections.find((section) => section.id === 'cover');
  const coverKpis = coverSection?.blocks.find((block) => block.type === 'kpis');
  const children: FileChild[] = [];
  if (logo) {
    children.push(imageRun(logo, 170, 60, meta.customer, language));
  } else {
    children.push(new Paragraph({ spacing: { after: 30 }, children: [] }));
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 500 },
      children: [textRun(meta.classification, { size: 14, bold: true, color: 'B91C1C' })],
    }),
  );
  children.push(
    new Paragraph({
      spacing: { after: 120 },
      children: [textRun(t(language, 'report.environment').toUpperCase(), { size: 14, bold: true, color: accent })],
    }),
  );
  children.push(
    new Paragraph({
      spacing: { after: 160 },
      children: [textRun(meta.title, { size: 60, bold: true, color: COLORS.ink })],
    }),
  );
  if (meta.subtitle) {
    children.push(
      new Paragraph({
        spacing: { after: 260 },
        children: [textRun(meta.subtitle, { size: 25, color: '475569' })],
      }),
    );
  }
  children.push(
    new Paragraph({
      spacing: { after: 160 },
      border: {
        top: { style: BorderStyle.SINGLE, size: 6, color: COLORS.line, space: 1 },
      },
      children: [textRun(meta.customer, { size: 34, bold: true, color: COLORS.ink })],
    }),
  );
  children.push(
    new Table({
      width: { size: TABLE_WIDTH, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
        bottom: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
        left: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
        right: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: COLORS.white },
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            ['preparedBy', meta.preparedBy],
            ['reportDate', formatDate(meta.reportDate, language)],
            ['version', meta.version],
          ].map(
            ([labelKey, value]) =>
              new TableCell({
                width: { size: Math.floor(CONTENT_WIDTH / 3), type: WidthType.DXA },
                children: [
                  new Paragraph({
                    spacing: { after: 30 },
                    children: [textRun(t(language, `report.${labelKey}`), { size: 13, bold: true, color: COLORS.muted })],
                  }),
                  new Paragraph({
                    children: [textRun(String(value), { size: 18, color: COLORS.ink })],
                  }),
                ],
              }),
          ),
        }),
      ],
    }),
  );
  children.push(new Paragraph({ spacing: { after: 320 }, children: [] }));
  if (coverKpis?.type === 'kpis') {
    children.push(kpiTable(coverKpis.items));
  }
  return children;
}

export async function buildDocxBlob(
  report: ReportDocument,
  assets: ReportAssets,
): Promise<Blob> {
  const language = report.meta.language;
  const accent = plain(report.meta.accentColor);
  const hasCover = report.sections.some((section) => section.id === 'cover');
  const cover: ISectionOptions | null = hasCover
    ? {
        properties: {
          page: {
            size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
            margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
          },
        },
        children: coverChildren(report, assets),
      }
    : null;

  const header = new Header({
    children: [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_WIDTH }],
        children: [
          textRun(report.meta.title, { size: 13, color: '94A3B8' }),
          textRun(`\t${report.meta.classification}`, { size: 13, color: '94A3B8' }),
        ],
      }),
    ],
  });
  const footer = new Footer({
    children: [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_WIDTH }],
        children: [
          textRun(report.meta.title, { size: 12, color: '94A3B8' }),
          new TextRun({ text: '\t', size: 12 }),
          textRun(`${t(language, 'report.page')} `, { size: 12, color: '94A3B8' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 12, color: '94A3B8' }),
          textRun(` ${t(language, 'report.of')} `, { size: 12, color: '94A3B8' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 12, color: '94A3B8' }),
        ],
      }),
    ],
  });

  const mainChildren: FileChild[] = [];
  mainChildren.push(
    new Paragraph({
      spacing: { after: 140 },
      children: [textRun(t(language, 'preview.contents'), { size: 36, bold: true, color: COLORS.ink })],
    }),
    new TableOfContents(t(language, 'preview.contents'), {
      hyperlink: true,
      headingStyleRange: '1-2',
      beginDirty: true,
      tabLeader: LeaderType.DOT,
    }),
  );

  const numberedSections = report.sections.filter((section) => section.id !== 'cover');
  numberedSections.forEach((section, index) => {
    mainChildren.push(
      heading(
        `${String(index + 1).padStart(2, '0')} · ${section.title}`,
        1,
        index === 0 || section.startOnNewPage,
        accent,
      ),
    );
    mainChildren.push(
      new Paragraph({
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 8, color: accent, space: 4 },
        },
        spacing: { after: 180 },
        children: [],
      }),
    );
    mainChildren.push(...blocksToDocx(section.blocks, report, assets));
  });

  const main: ISectionOptions = {
    properties: {
      ...(hasCover ? { type: SectionType.NEXT_PAGE } : {}),
      page: {
        size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
        margin: { top: 1080, right: MARGIN, bottom: 1080, left: MARGIN },
        pageNumbers: { start: 1 },
      },
    },
    headers: { default: header },
    footers: { default: footer },
    children: mainChildren,
  };

  const document = new Document({
    title: report.meta.title,
    subject: report.meta.subtitle,
    creator: report.meta.preparedBy,
    description: t(language, 'export.description', { customer: report.meta.customer }),
    keywords: `VMware, vSphere, ${report.meta.customer}`,
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 20, color: COLORS.body },
          paragraph: { spacing: { after: 90 } },
        },
      },
    },
    sections: cover ? [cover, main] : [main],
  });
  return Packer.toBlob(document);
}

export function docxFilename(report: ReportDocument): string {
  const customer = sanitizeFilename(report.meta.customer || report.meta.title);
  const date = report.meta.reportDate || new Date().toISOString().slice(0, 10);
  return `${customer}-${date}-report.docx`;
}
