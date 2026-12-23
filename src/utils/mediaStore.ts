import {useEffect, useState} from 'react';
import {MAX_GIF_BYTES, compressGifToFit} from './gifCompress';

const DB_NAME = 'expietask_media_v1';
const STORE_NAME = 'assets';

export interface StoredMediaAsset {
  id: string;
  blob: Blob;
  mime: string;
  size: number;
  posterDataUrl?: string;
  updatedAt: number;
}

const memoryFallback = new Map<string, StoredMediaAsset>();
const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href.slice(0, 600);
    }
    return '';
  } catch {
    return '';
  }
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function capturePosterSnapshot(file: File, maxDim = 640): Promise<string | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (val?: string) => {
      URL.revokeObjectURL(url);
      resolve(val);
    };
    img.onerror = () => done(undefined);
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return done(undefined);
        ctx.drawImage(img, 0, 0, w, h);
        done(canvas.toDataURL('image/jpeg', 0.68));
      } catch {
        done(undefined);
      }
    };
    img.src = url;
  });
}

export async function saveUploadedMedia(
  slotPrefix: 'bg' | 'sticker',
  file: File,
  onProgress?: (msg: string) => void
): Promise<{
  id: string;
  mime: string;
  size: number;
  isGif: boolean;
  hasPoster: boolean;
  compressed: boolean;
  originalSize: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a GIF, PNG, JPG, or WebP image file.');
  }

  const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
  let blobToStore: Blob = file;
  let posterDataUrl: string | undefined;
  let compressed = false;
  const originalSize = file.size;

  // Preserve animated GIFs and WebPs untouched when <= 8 MB so frames stay lossless.
  // If a GIF exceeds 8 MB, automatically compress it progressively to fit under 8 MB.
  if (isGif) {
    if (file.size > MAX_GIF_BYTES) {
      const result = await compressGifToFit(file, onProgress);
      blobToStore = result.blob;
      compressed = result.compressed;
    }
    const gifFileForPoster =
      blobToStore instanceof File
        ? blobToStore
        : new File([blobToStore], file.name, {type: 'image/gif'});
    posterDataUrl = await capturePosterSnapshot(gifFileForPoster, slotPrefix === 'sticker' ? 320 : 640);
  } else if (file.type === 'image/webp') {
    if (file.size > MAX_GIF_BYTES) {
      throw new Error('WebP file is over 8 MB. Try a smaller WebP or GIF (GIFs auto-compress).');
    }
    posterDataUrl = await capturePosterSnapshot(file, slotPrefix === 'sticker' ? 320 : 640);
  } else {
    // Re-encode large static photos down cleanly to save memory on weak devices.
    const staticPoster = await capturePosterSnapshot(file, slotPrefix === 'sticker' ? 360 : 1280);
    if (staticPoster) {
      try {
        const res = await fetch(staticPoster);
        blobToStore = await res.blob();
        posterDataUrl = staticPoster;
      } catch {
        blobToStore = file;
      }
    }
  }

  const id = `${slotPrefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const record: StoredMediaAsset = {
    id,
    blob: blobToStore,
    mime: blobToStore.type || file.type,
    size: blobToStore.size,
    posterDataUrl,
    updatedAt: Date.now(),
  };

  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          memoryFallback.set(id, record);
          resolve();
        };
      } catch {
        memoryFallback.set(id, record);
        resolve();
      }
    });
  } else {
    memoryFallback.set(id, record);
  }

  // Prime object URL cache immediately for zero-flash display
  const prevUrl = objectUrlCache.get(id);
  if (prevUrl) URL.revokeObjectURL(prevUrl);
  objectUrlCache.set(id, URL.createObjectURL(blobToStore));

  return {
    id,
    mime: record.mime,
    size: record.size,
    isGif,
    hasPoster: Boolean(posterDataUrl),
    compressed,
    originalSize,
  };
}

export async function getMediaAsset(id: string): Promise<StoredMediaAsset | null> {
  if (!id) return null;
  const mem = memoryFallback.get(id);
  if (mem) return mem;
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as StoredMediaAsset | undefined) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteMediaAsset(id?: string): Promise<void> {
  if (!id) return;
  memoryFallback.delete(id);
  const cachedUrl = objectUrlCache.get(id);
  if (cachedUrl) {
    URL.revokeObjectURL(cachedUrl);
    objectUrlCache.delete(id);
  }
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface ResolvedMediaInfo {
  src: string;
  isGif: boolean;
  sizeBytes: number;
  hasPoster: boolean;
  sourceKind: 'none' | 'upload' | 'url' | 'legacy';
}

export function useMediaAssetUrl(
  assetId?: string,
  directUrl?: string,
  legacyDataUrl?: string,
  preferPoster = false
): ResolvedMediaInfo {
  const safeUrl = directUrl ? sanitizeHttpUrl(directUrl) : '';
  const [info, setInfo] = useState<ResolvedMediaInfo>(() => {
    if (safeUrl) {
      return {
        src: safeUrl,
        isGif: /\.gif(\?|#|$)/i.test(safeUrl),
        sizeBytes: 0,
        hasPoster: false,
        sourceKind: 'url',
      };
    }
    if (legacyDataUrl) {
      return {
        src: legacyDataUrl,
        isGif: legacyDataUrl.startsWith('data:image/gif'),
        sizeBytes: 0,
        hasPoster: false,
        sourceKind: 'legacy',
      };
    }
    return {src: '', isGif: false, sizeBytes: 0, hasPoster: false, sourceKind: 'none'};
  });

  useEffect(() => {
    let cancelled = false;

    if (!assetId) {
      if (safeUrl) {
        setInfo({
          src: safeUrl,
          isGif: /\.gif(\?|#|$)/i.test(safeUrl),
          sizeBytes: 0,
          hasPoster: false,
          sourceKind: 'url',
        });
      } else if (legacyDataUrl) {
        setInfo({
          src: legacyDataUrl,
          isGif: legacyDataUrl.startsWith('data:image/gif'),
          sizeBytes: 0,
          hasPoster: false,
          sourceKind: 'legacy',
        });
      } else {
        setInfo({src: '', isGif: false, sizeBytes: 0, hasPoster: false, sourceKind: 'none'});
      }
      return;
    }

    void getMediaAsset(assetId).then((asset) => {
      if (cancelled) return;
      if (!asset) {
        if (safeUrl) {
          setInfo({
            src: safeUrl,
            isGif: /\.gif(\?|#|$)/i.test(safeUrl),
            sizeBytes: 0,
            hasPoster: false,
            sourceKind: 'url',
          });
        } else if (legacyDataUrl) {
          setInfo({
            src: legacyDataUrl,
            isGif: legacyDataUrl.startsWith('data:image/gif'),
            sizeBytes: 0,
            hasPoster: false,
            sourceKind: 'legacy',
          });
        } else {
          setInfo({src: '', isGif: false, sizeBytes: 0, hasPoster: false, sourceKind: 'none'});
        }
        return;
      }

      if (preferPoster && asset.posterDataUrl) {
        setInfo({
          src: asset.posterDataUrl,
          isGif: asset.mime === 'image/gif',
          sizeBytes: asset.size,
          hasPoster: true,
          sourceKind: 'upload',
        });
        return;
      }

      let url = objectUrlCache.get(asset.id);
      if (!url) {
        url = URL.createObjectURL(asset.blob);
        objectUrlCache.set(asset.id, url);
      }
      setInfo({
        src: url,
        isGif: asset.mime === 'image/gif',
        sizeBytes: asset.size,
        hasPoster: Boolean(asset.posterDataUrl),
        sourceKind: 'upload',
      });
    });

    return () => {
      cancelled = true;
    };
  }, [assetId, safeUrl, legacyDataUrl, preferPoster]);

  return info;
}
