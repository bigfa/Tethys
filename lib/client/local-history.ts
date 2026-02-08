import type { UploadInputSource } from "@/lib/input/normalize-image-input";

const STORAGE_KEY = "tethys_local_history_v1";
const LEGACY_STORAGE_KEYS = ["tethys_local_free_history_v1"];
const DEFAULT_MAX_ITEMS = 20;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type LocalHistoryItem = {
  id: string;
  jobId: string;
  createdAt: string;
  source: UploadInputSource;
  previewDataUrl: string;
  outputDataUrl: string;
  quotaUsed: number;
  quotaRemaining: number;
};

function getStorage(storage?: StorageLike): StorageLike | null {
  if (storage) {
    return storage;
  }

  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

function normalizeHistoryEntry(value: unknown): LocalHistoryItem | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const raw = value as Partial<LocalHistoryItem>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.jobId !== "string" ||
    typeof raw.createdAt !== "string" ||
    typeof raw.previewDataUrl !== "string" ||
    typeof raw.outputDataUrl !== "string" ||
    typeof raw.quotaUsed !== "number" ||
    typeof raw.quotaRemaining !== "number" ||
    (raw.source !== "file" && raw.source !== "drop" && raw.source !== "paste" && raw.source !== "url")
  ) {
    return null;
  }

  return {
    id: raw.id,
    jobId: raw.jobId,
    createdAt: raw.createdAt,
    source: raw.source,
    previewDataUrl: raw.previewDataUrl,
    outputDataUrl: raw.outputDataUrl,
    quotaUsed: raw.quotaUsed,
    quotaRemaining: raw.quotaRemaining
  };
}

function parseStoredHistory(serialized: string | null): LocalHistoryItem[] {
  if (!serialized) {
    return [];
  }

  try {
    const parsed = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map(normalizeHistoryEntry)
      .filter((item): item is LocalHistoryItem => Boolean(item));
  } catch {
    return [];
  }
}

function migrateLegacyHistory(storage: StorageLike): LocalHistoryItem[] {
  for (const legacyKey of LEGACY_STORAGE_KEYS) {
    const raw = storage.getItem(legacyKey);
    if (!raw) {
      continue;
    }

    const parsed = parseStoredHistory(raw);

    if (parsed.length) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // noop
      }
    }

    try {
      storage.removeItem(legacyKey);
    } catch {
      // noop
    }

    return parsed;
  }

  return [];
}

export function readLocalHistory(storage?: StorageLike): LocalHistoryItem[] {
  const adapter = getStorage(storage);
  if (!adapter) {
    return [];
  }

  const current = adapter.getItem(STORAGE_KEY);
  if (current !== null) {
    return parseStoredHistory(current);
  }

  return migrateLegacyHistory(adapter);
}

function writeWithEviction(
  items: LocalHistoryItem[],
  storage: StorageLike,
  maxItems: number
): LocalHistoryItem[] {
  let candidate = items.slice(0, maxItems);

  while (candidate.length > 0) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(candidate));
      return candidate;
    } catch {
      candidate = candidate.slice(0, candidate.length - 1);
    }
  }

  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // noop
  }
  return [];
}

export function appendLocalHistory(
  item: LocalHistoryItem,
  options?: { maxItems?: number; storage?: StorageLike }
): LocalHistoryItem[] {
  const adapter = getStorage(options?.storage);
  if (!adapter) {
    return [];
  }

  const maxItems = options?.maxItems ?? DEFAULT_MAX_ITEMS;
  const existing = readLocalHistory(adapter);
  const deduped = existing.filter((entry) => entry.id !== item.id);
  const next = [item, ...deduped];

  return writeWithEviction(next, adapter, maxItems);
}

export function clearLocalHistory(storage?: StorageLike): void {
  const adapter = getStorage(storage);
  if (!adapter) {
    return;
  }

  try {
    adapter.removeItem(STORAGE_KEY);
  } catch {
    // noop
  }

  for (const legacyKey of LEGACY_STORAGE_KEYS) {
    try {
      adapter.removeItem(legacyKey);
    } catch {
      // noop
    }
  }
}

export const LOCAL_HISTORY_MAX_ITEMS = DEFAULT_MAX_ITEMS;
