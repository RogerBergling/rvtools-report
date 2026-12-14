import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../src/demo/demo';
import { buildConfigArchive, importConfigFile } from '../src/lib/config';

describe('config archive', () => {
  it('round-trips a workspace without external uploads', async () => {
    const workspace = createDemoWorkspace();
    workspace.settings.customerName = 'Archive Test AB';
    workspace.clusterNotes['PROD-CLUSTER'].summary = 'A note that must survive the round trip';
    const archive = await buildConfigArchive(workspace);
    expect(archive.filename.endsWith('.rvtconfig')).toBe(true);
    const file = new File([archive.blob], archive.filename, { type: 'application/zip' });
    const imported = await importConfigFile(file);
    expect(imported.snapshot.dataset?.vms).toHaveLength(workspace.dataset?.vms.length ?? 0);
    expect(imported.snapshot.settings.customerName).toBe('Archive Test AB');
    expect(imported.snapshot.clusterNotes['PROD-CLUSTER'].summary).toContain('survive');
    expect(imported.images.size).toBe(0);
  });

  it('rejects a malformed archive', async () => {
    const file = new File(['not a config'], 'broken.rvtconfig', { type: 'application/zip' });
    await expect(importConfigFile(file)).rejects.toThrow();
  });
});
