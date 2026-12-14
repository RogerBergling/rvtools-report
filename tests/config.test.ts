import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../src/demo/demo';
import { buildConfigArchive, importConfigFile } from '../src/lib/config';
import { validateWorkspaceSnapshot } from '../src/lib/validation';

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
    expect(imported.snapshot.runbooks).toHaveLength(1);
    expect(imported.snapshot.runbooks[0].code).toContain('Get-VMHost');
    expect(imported.snapshot.datacenterNotes.PROD.summary).toContain('Primary production datacenter');
  });

  it('fills defaults for older configs without tags, notes, Veeam targets or custom folders', () => {
    const legacy = structuredClone(createDemoWorkspace()) as unknown as Record<string, unknown>;
    const veeam = legacy.veeam as Record<string, unknown>;
    delete veeam.targets;
    delete veeam.customFolders;
    delete legacy.runbooks;
    delete legacy.datacenterNotes;
    for (const job of veeam.jobs as Array<Record<string, unknown>>) delete job.sourceTags;
    const dataset = legacy.dataset as Record<string, unknown>;
    for (const vm of dataset.vms as Array<Record<string, unknown>>) delete vm.tags;
    const validated = validateWorkspaceSnapshot(legacy);
    expect(validated.snapshot.veeam.targets).toEqual([]);
    expect(validated.snapshot.veeam.customFolders).toEqual([]);
    expect(validated.snapshot.runbooks).toEqual([]);
    expect(validated.snapshot.datacenterNotes).toEqual({});
    expect(validated.snapshot.veeam.jobs.every((job) => Array.isArray(job.sourceTags))).toBe(true);
    expect(validated.snapshot.dataset?.vms.every((vm) => Array.isArray(vm.tags))).toBe(true);
  });

  it('rejects a malformed archive', async () => {
    const file = new File(['not a config'], 'broken.rvtconfig', { type: 'application/zip' });
    await expect(importConfigFile(file)).rejects.toThrow();
  });
});
