import { describe, expect, it } from "vitest";

import { shouldPersistLocalHistoryEntry } from "@/lib/client/local-history-policy";
import { shouldAttemptUrlPreview } from "@/lib/input/url-preview-policy";

describe("UI local-history and URL error policies", () => {
  it("persists local history for pro-style unlimited quota responses", () => {
    const persist = shouldPersistLocalHistoryEntry({
      downloadUrl: "data:image/png;base64,abc",
      quota: {
        used: 42,
        remaining: -1
      }
    });

    expect(persist).toBe(true);
  });

  it("persists local history when download URL exists even if quota payload is missing", () => {
    const persist = shouldPersistLocalHistoryEntry({
      downloadUrl: "data:image/png;base64,abc"
    });

    expect(persist).toBe(true);
  });

  it("does not auto-retry the same URL after one attempted proxy fetch", () => {
    const shouldRetrySameUrl = shouldAttemptUrlPreview({
      normalizedUrl: "https://example.com/a.png",
      lastLoadedUrl: null,
      lastAttemptedUrl: "https://example.com/a.png"
    });

    const shouldAttemptChangedUrl = shouldAttemptUrlPreview({
      normalizedUrl: "https://example.com/b.png",
      lastLoadedUrl: null,
      lastAttemptedUrl: "https://example.com/a.png"
    });

    expect(shouldRetrySameUrl).toBe(false);
    expect(shouldAttemptChangedUrl).toBe(true);
  });
});
