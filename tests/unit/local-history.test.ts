import { describe, expect, it } from "vitest";

import {
  appendLocalHistory,
  clearLocalHistory,
  readLocalHistory,
  type LocalHistoryItem
} from "@/lib/client/local-history";

class MemoryStorage implements Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  private readonly data = new Map<string, string>();

  constructor(private readonly maxBytes = Number.POSITIVE_INFINITY) {}

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (value.length > this.maxBytes) {
      throw new Error("Quota exceeded");
    }

    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

function sampleHistoryItem(id: string): LocalHistoryItem {
  return {
    id,
    jobId: id,
    createdAt: new Date(2026, 1, 8, 10, 0, Number(id.replace(/\D/g, "")) || 0).toISOString(),
    source: "file",
    previewDataUrl: `data:image/png;base64,preview-${id}`,
    outputDataUrl: `data:image/png;base64,output-${id}`,
    quotaUsed: 1,
    quotaRemaining: 9
  };
}

describe("local history persistence", () => {
  it("appends and reads entries in newest-first order", () => {
    const storage = new MemoryStorage();
    appendLocalHistory(sampleHistoryItem("job-1"), { storage, maxItems: 20 });
    appendLocalHistory(sampleHistoryItem("job-2"), { storage, maxItems: 20 });

    const history = readLocalHistory(storage);
    expect(history).toHaveLength(2);
    expect(history[0].id).toBe("job-2");
    expect(history[1].id).toBe("job-1");
  });

  it("keeps only latest maxItems entries", () => {
    const storage = new MemoryStorage();
    appendLocalHistory(sampleHistoryItem("job-1"), { storage, maxItems: 2 });
    appendLocalHistory(sampleHistoryItem("job-2"), { storage, maxItems: 2 });
    appendLocalHistory(sampleHistoryItem("job-3"), { storage, maxItems: 2 });

    const history = readLocalHistory(storage);
    expect(history).toHaveLength(2);
    expect(history.map((item) => item.id)).toEqual(["job-3", "job-2"]);
  });

  it("evicts oldest entries when storage quota is small", () => {
    const storage = new MemoryStorage(280);

    appendLocalHistory(sampleHistoryItem("job-1"), { storage, maxItems: 20 });
    appendLocalHistory(sampleHistoryItem("job-2"), { storage, maxItems: 20 });
    appendLocalHistory(sampleHistoryItem("job-3"), { storage, maxItems: 20 });

    const history = readLocalHistory(storage);
    expect(history.length).toBeGreaterThan(0);
    expect(history.length).toBeLessThanOrEqual(2);
    expect(history[0].id).toBe("job-3");
  });

  it("clears history cleanly", () => {
    const storage = new MemoryStorage();
    appendLocalHistory(sampleHistoryItem("job-1"), { storage, maxItems: 20 });
    clearLocalHistory(storage);
    expect(readLocalHistory(storage)).toEqual([]);
  });

  it("migrates legacy storage key to the current key", () => {
    const storage = new MemoryStorage();
    const legacyKey = "tethys_local_free_history_v1";
    const currentKey = "tethys_local_history_v1";
    storage.setItem(legacyKey, JSON.stringify([sampleHistoryItem("job-legacy")]));

    const history = readLocalHistory(storage);

    expect(history).toHaveLength(1);
    expect(history[0].id).toBe("job-legacy");
    expect(storage.getItem(currentKey)).toBeTruthy();
    expect(storage.getItem(legacyKey)).toBeNull();
  });
});
