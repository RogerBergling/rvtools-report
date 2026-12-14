import type { WorkspaceSnapshot } from '../domain/types';

const DB_NAME = 'rvtools-report';
const DB_VERSION = 1;
const WORKSPACE_STORE = 'workspace';
const IMAGE_STORE = 'images';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in globalThis)) {
    return Promise.reject(new Error('IndexedDB is not available in this browser.'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(WORKSPACE_STORE)) {
        db.createObjectStore(WORKSPACE_STORE);
      }
      if (!db.objectStoreNames.contains(IMAGE_STORE)) {
        db.createObjectStore(IMAGE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB.'));
    request.onblocked = () => reject(new Error('IndexedDB is blocked by another tab.'));
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

export async function saveWorkspaceSnapshot(snapshot: WorkspaceSnapshot): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(WORKSPACE_STORE, 'readwrite');
  transaction.objectStore(WORKSPACE_STORE).put(snapshot, 'current');
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save workspace.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Workspace save aborted.'));
  });
}

export async function loadWorkspaceSnapshot(): Promise<WorkspaceSnapshot | null> {
  const db = await openDatabase();
  const transaction = db.transaction(WORKSPACE_STORE, 'readonly');
  const result = await requestToPromise(
    transaction.objectStore(WORKSPACE_STORE).get('current') as IDBRequest<
      WorkspaceSnapshot | undefined
    >,
  );
  return result ?? null;
}

export async function saveImageBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(IMAGE_STORE, 'readwrite');
  transaction.objectStore(IMAGE_STORE).put(blob, id);
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save image.'));
  });
}

export async function loadImageBlob(id: string): Promise<Blob | null> {
  const db = await openDatabase();
  const transaction = db.transaction(IMAGE_STORE, 'readonly');
  const result = await requestToPromise(
    transaction.objectStore(IMAGE_STORE).get(id) as IDBRequest<Blob | undefined>,
  );
  return result ?? null;
}

export async function deleteImageBlob(id: string): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(IMAGE_STORE, 'readwrite');
  transaction.objectStore(IMAGE_STORE).delete(id);
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not delete image.'));
  });
}

export async function clearLocalWorkspace(): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction([WORKSPACE_STORE, IMAGE_STORE], 'readwrite');
  transaction.objectStore(WORKSPACE_STORE).clear();
  transaction.objectStore(IMAGE_STORE).clear();
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear workspace.'));
  });
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null;
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
}
