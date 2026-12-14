// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../src/demo/demo';
import { buildDiagramSet, diagramToDrawio, diagramToSvg } from '../src/diagrams';
import { veeamCoverage } from '../src/domain/metrics';

describe('draw.io output', () => {
  const workspace = createDemoWorkspace();
  const coverage = veeamCoverage(workspace.dataset!, workspace.veeam.jobs);
  const diagrams = buildDiagramSet(
    workspace.dataset!,
    workspace.settings,
    coverage,
    workspace.veeam.jobs,
  );

  it('produces well-formed draw.io XML for every diagram', () => {
    for (const diagram of Object.values(diagrams)) {
      if (!diagram) continue;
      const xml = diagramToDrawio(diagram);
      const parsed = new DOMParser().parseFromString(xml, 'application/xml');
      expect(parsed.getElementsByTagName('parsererror')).toHaveLength(0);
      const cells = parsed.getElementsByTagName('mxCell');
      expect(cells.length).toBeGreaterThan(2);
      const ids = Array.from(cells).map((cell) => cell.getAttribute('id'));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('produces well-formed SVG for every diagram', () => {
    for (const diagram of Object.values(diagrams)) {
      if (!diagram) continue;
      const svg = diagramToSvg(diagram);
      const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(parsed.getElementsByTagName('parsererror')).toHaveLength(0);
    }
  });
});
