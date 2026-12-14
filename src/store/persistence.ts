import { useEffect } from 'react';
import { useWorkspace, selectSnapshot } from './workspace';
import { useUi } from './ui';
import { loadWorkspaceSnapshot, saveWorkspaceSnapshot } from '../lib/db';
import { validateWorkspaceSnapshot } from '../lib/validation';

export function usePersistence(): void {
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const snapshot = await loadWorkspaceSnapshot();
        if (cancelled) return;
        if (snapshot) {
          try {
            const validated = validateWorkspaceSnapshot(snapshot);
            useWorkspace.getState().hydrate(validated.snapshot);
          } catch {
            useUi.getState().showToast('The locally saved workspace could not be restored.', 'danger');
          }
        }
      } catch {
        useUi
          .getState()
          .showToast('Local browser storage is unavailable; changes will not survive a reload.', 'warning');
      } finally {
        if (!cancelled) useWorkspace.getState().setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const flush = () => {
      if (!useWorkspace.getState().hydrated) return;
      void saveWorkspaceSnapshot(selectSnapshot(useWorkspace.getState())).catch(() => {
        // The next change retries; never block the page from closing.
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    let lastSnapshot = selectSnapshot(useWorkspace.getState());
    const unsubscribe = useWorkspace.subscribe((state) => {
      if (!state.hydrated) return;
      const nextSnapshot = selectSnapshot(state);
      const changed =
        state.dataset !== lastSnapshot.dataset ||
        state.settings !== lastSnapshot.settings ||
        state.clusterNotes !== lastSnapshot.clusterNotes ||
        state.hostNotes !== lastSnapshot.hostNotes ||
        state.sectionNotes !== lastSnapshot.sectionNotes ||
        state.veeam !== lastSnapshot.veeam ||
        state.attachments !== lastSnapshot.attachments;
      lastSnapshot = nextSnapshot;
      if (!changed) return;
      if (timer !== null) window.clearTimeout(timer);
      useUi.getState().setSaveState('saving');
      timer = window.setTimeout(() => {
        void (async () => {
          try {
            const snapshot = selectSnapshot(useWorkspace.getState());
            await saveWorkspaceSnapshot(snapshot);
            useWorkspace.getState().setLastSavedAt(snapshot.savedAt);
            useUi.getState().setSaveState('saved');
          } catch {
            useUi.getState().setSaveState('error');
          }
        })();
      }, 600);
    });
    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);
}
