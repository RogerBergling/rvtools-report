import type {
  Dataset,
  EnvironmentStats,
  Language,
  ReportSectionId,
  ReportSettings,
  VeeamCoverage,
} from '../domain/types';
import type { DiagramModel } from '../diagrams';

export interface ReportMeta {
  title: string;
  subtitle: string;
  customer: string;
  preparedBy: string;
  preparedFor: string;
  reportDate: string;
  version: string;
  classification: string;
  language: Language;
  accentColor: string;
  generatedAt: string;
  logoAttachmentId: string | null;
  documentControl: Array<{ label: string; value: string }>;
  source: Dataset['source'];
  settings: ReportSettings;
}

export interface ReportTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  width?: number;
}

export interface ReportParagraph {
  type: 'paragraph';
  text: string;
  label?: string;
  muted?: boolean;
}

export interface ReportBullets {
  type: 'bullets';
  items: string[];
}

export interface ReportCallout {
  type: 'callout';
  tone: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  text: string;
}

export interface ReportKpis {
  type: 'kpis';
  items: Array<{ label: string; value: string; detail?: string }>;
}

export interface ReportTable {
  type: 'table';
  columns: ReportTableColumn[];
  rows: string[][];
  caption?: string;
  compact?: boolean;
  emptyText?: string;
}

export interface ReportImages {
  type: 'images';
  items: Array<{ attachmentId: string; caption: string; alt: string; notes: string }>;
}

export interface ReportDiagram {
  type: 'diagram';
  diagram: DiagramModel;
  title: string;
  caption: string;
  drawioName: string;
}

export interface ReportSubheading {
  type: 'subheading';
  text: string;
}

export interface ReportCode {
  type: 'code';
  language: string;
  code: string;
}

export interface ReportPageBreak {
  type: 'pageBreak';
}

export type ReportBlock =
  | ReportParagraph
  | ReportBullets
  | ReportCallout
  | ReportKpis
  | ReportTable
  | ReportImages
  | ReportDiagram
  | ReportCode
  | ReportSubheading
  | ReportPageBreak;

export interface ReportSection {
  id: ReportSectionId;
  title: string;
  blocks: ReportBlock[];
  startOnNewPage: boolean;
}

export interface ReportDocument {
  meta: ReportMeta;
  sections: ReportSection[];
  stats: EnvironmentStats;
  coverage: VeeamCoverage;
  diagrams: DiagramModel[];
  dataset: Dataset;
  scopedDataset: Dataset;
  attachmentIds: string[];
}

export type ReportBuilder = (params: {
  settings: ReportSettings;
  dataset: Dataset;
  scoped: Dataset;
  coverage: VeeamCoverage;
}) => ReportSection[];
