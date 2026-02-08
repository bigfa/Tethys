"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";

import { CompareReveal } from "@/app/components/preview/CompareReveal";
import {
  LOCAL_HISTORY_MAX_ITEMS,
  appendLocalHistory,
  clearLocalHistory,
  readLocalHistory,
  type LocalHistoryItem
} from "@/lib/client/local-history";
import {
  fileFromClipboardEvent,
  fileFromDataTransfer,
  isSupportedImageFile,
  toDataUrl,
  type UploadInputSource
} from "@/lib/input/normalize-image-input";
import { normalizeImageUrlInput } from "@/lib/input/url-ingest";

type ProcessResult = {
  jobId: string;
  status: string;
  downloadUrl?: string;
  errorCode?: string | null;
  quota?: {
    used: number;
    remaining: number;
  };
};

type HomeUploadWorkbenchProps = {
  canProcess: boolean;
};

type ProcessPayload = {
  processed: ProcessResult;
  source: UploadInputSource;
  compareOriginalSrc: string;
  historyPreviewSrc: string;
};

const JOB_POLL_INTERVAL_MS = 900;
const JOB_POLL_MAX_ATTEMPTS = 70;

function sourceLabel(source: UploadInputSource | null): string {
  if (source === "drop") {
    return "Drag & Drop";
  }
  if (source === "paste") {
    return "Clipboard";
  }
  if (source === "url") {
    return "Image URL";
  }
  if (source === "file") {
    return "File Picker";
  }
  return "Unknown";
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString();
}

export function HomeUploadWorkbench({ canProcess }: HomeUploadWorkbenchProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);
  const requestEpochRef = useRef(0);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedSource, setSelectedSource] = useState<UploadInputSource | null>(null);
  const [selectedPreviewSrc, setSelectedPreviewSrc] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [compareOriginalSrc, setCompareOriginalSrc] = useState<string | null>(null);
  const [compareOutputSrc, setCompareOutputSrc] = useState<string | null>(null);
  const [localHistory, setLocalHistory] = useState<LocalHistoryItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const normalizedUrl = useMemo(() => normalizeImageUrlInput(urlInput), [urlInput]);
  const stageOriginalSrc = compareOriginalSrc ?? selectedPreviewSrc ?? normalizedUrl ?? null;
  const stageInputHint = "Click stage to upload, or drag/drop, paste image, and paste URL.";

  const clearObjectPreview = useCallback(() => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }, []);

  const cancelInFlight = useCallback(() => {
    requestEpochRef.current += 1;
    setProcessing(false);
  }, []);

  const setSelectionFromFile = useCallback(
    (file: File, source: UploadInputSource) => {
      if (!isSupportedImageFile(file)) {
        return false;
      }

      cancelInFlight();
      clearObjectPreview();

      const previewUrl = URL.createObjectURL(file);
      previewObjectUrlRef.current = previewUrl;

      setSelectedFile(file);
      setSelectedSource(source);
      setSelectedPreviewSrc(previewUrl);
      setSelectedFileName(file.name);
      setCompareOriginalSrc(previewUrl);
      setCompareOutputSrc(null);
      setResult(null);
      setMessage(`Image ready from ${sourceLabel(source)}.`);
      return true;
    },
    [cancelInFlight, clearObjectPreview]
  );

  const setSelectionFromUrl = useCallback(
    (rawValue: string, source: UploadInputSource) => {
      cancelInFlight();
      clearObjectPreview();

      const normalized = normalizeImageUrlInput(rawValue);
      setUrlInput(rawValue);
      setSelectedSource(source);
      setSelectedFile(null);

      if (!normalized) {
        setSelectedPreviewSrc(null);
        setSelectedFileName(rawValue || null);
        setCompareOriginalSrc(null);
        setCompareOutputSrc(null);
        setResult(null);
        return;
      }

      setSelectedPreviewSrc(normalized);
      setSelectedFileName(normalized);
      setCompareOriginalSrc(normalized);
      setCompareOutputSrc(null);
      setResult(null);
      setMessage("Image URL ready to process.");
    },
    [cancelInFlight, clearObjectPreview]
  );

  useEffect(() => {
    setLocalHistory(readLocalHistory());

    return () => {
      cancelInFlight();
      clearObjectPreview();
    };
  }, [cancelInFlight, clearObjectPreview]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = fileFromClipboardEvent(event);
      if (file) {
        event.preventDefault();
        setSelectionFromFile(file, "paste");
        return;
      }

      const maybeUrl = normalizeImageUrlInput(event.clipboardData?.getData("text/plain") ?? "");
      if (maybeUrl) {
        event.preventDefault();
        setSelectionFromUrl(maybeUrl, "url");
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [setSelectionFromFile, setSelectionFromUrl]);

  async function sendProcessRequest(compareOriginalPreview: string): Promise<ProcessPayload | null> {
    async function pollQueuedJob(jobId: string): Promise<ProcessResult | null> {
      for (let attempt = 0; attempt < JOB_POLL_MAX_ATTEMPTS; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, JOB_POLL_INTERVAL_MS));

        const statusResponse = await fetch(`/api/images/jobs/${jobId}`);
        const statusData = (await statusResponse.json()) as unknown;
        if (!statusResponse.ok) {
          const errorMessage: string =
            typeof statusData === "object" &&
            statusData !== null &&
            "error" in statusData &&
            typeof (statusData as { error?: { message?: string } }).error?.message === "string"
              ? (statusData as { error?: { message?: string } }).error?.message ??
                "Failed to fetch processing status."
              : "Failed to fetch processing status.";
          setMessage(errorMessage);
          return null;
        }

        const statusResult = statusData as ProcessResult;
        if (statusResult.status === "succeeded" || statusResult.status === "failed") {
          return statusResult;
        }
      }

      setMessage("Processing is taking longer than expected. Please try again shortly.");
      return null;
    }

    if (selectedFile) {
      const formData = new FormData();
      formData.set("image", selectedFile);

      const response = await fetch("/api/images/process", {
        method: "POST",
        body: formData
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error?.message ?? "Processing failed.");
        return null;
      }

      const initial = data as ProcessResult;
      const finalResult =
        initial.status === "succeeded" ? initial : await pollQueuedJob(initial.jobId);
      if (!finalResult) {
        return null;
      }

      return {
        processed: finalResult,
        source: selectedSource ?? "file",
        compareOriginalSrc: compareOriginalPreview,
        historyPreviewSrc: await toDataUrl(selectedFile)
      };
    }

    if (!normalizedUrl) {
      setMessage("Provide an image file, paste from clipboard, or paste a valid image URL.");
      return null;
    }

    const response = await fetch("/api/images/process", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        imageUrl: normalizedUrl
      })
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error?.message ?? "Processing failed.");
      return null;
    }

    const initial = data as ProcessResult;
    const finalResult = initial.status === "succeeded" ? initial : await pollQueuedJob(initial.jobId);
    if (!finalResult) {
      return null;
    }

    return {
      processed: finalResult,
      source: "url",
      compareOriginalSrc: normalizedUrl,
      historyPreviewSrc: normalizedUrl
    };
  }

  async function onProcess() {
    if (!stageOriginalSrc) {
      setMessage("Provide an image file, paste from clipboard, or paste a valid image URL.");
      return;
    }

    if (!canProcess) {
      setMessage("Preview is available. Log in to run background removal.");
      return;
    }

    const requestEpoch = requestEpochRef.current + 1;
    requestEpochRef.current = requestEpoch;

    setProcessing(true);
    setMessage(null);
    setResult(null);
    setCompareOriginalSrc(stageOriginalSrc);
    setCompareOutputSrc(null);

    try {
      const payload = await sendProcessRequest(stageOriginalSrc);
      if (requestEpoch !== requestEpochRef.current) {
        return;
      }

      if (!payload) {
        setResult(null);
        return;
      }

      const { processed, source, compareOriginalSrc: resolvedOriginal, historyPreviewSrc } = payload;

      if (processed.status === "failed") {
        setResult(processed);
        setCompareOriginalSrc(resolvedOriginal);
        setCompareOutputSrc(null);
        setMessage("Background removal failed. Please retry with another image.");
        return;
      }

      setResult(processed);
      setCompareOriginalSrc(resolvedOriginal);
      setCompareOutputSrc(processed.downloadUrl ?? null);

      if (source === "url") {
        setSelectedSource("url");
        setSelectedPreviewSrc(resolvedOriginal);
        setSelectedFile(null);
        setSelectedFileName(resolvedOriginal);
        clearObjectPreview();
      }

      if (
        processed.downloadUrl &&
        processed.quota &&
        processed.quota.remaining >= 0 &&
        (source === "file" || source === "drop" || source === "paste" || source === "url")
      ) {
        const nextHistory = appendLocalHistory({
          id: processed.jobId,
          jobId: processed.jobId,
          createdAt: new Date().toISOString(),
          source,
          previewDataUrl: historyPreviewSrc,
          outputDataUrl: processed.downloadUrl,
          quotaUsed: processed.quota.used,
          quotaRemaining: processed.quota.remaining
        });
        setLocalHistory(nextHistory);
      }
    } catch {
      if (requestEpoch === requestEpochRef.current) {
        setMessage("Request failed.");
        setResult(null);
      }
    } finally {
      if (requestEpoch === requestEpochRef.current) {
        setProcessing(false);
      }
    }
  }

  function onFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const candidate = event.target.files?.[0] ?? null;
    if (!candidate) {
      return;
    }

    if (!setSelectionFromFile(candidate, "file")) {
      setMessage("Only JPEG, PNG, and WebP are supported.");
    }
  }

  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragOver(false);
    const candidate = fileFromDataTransfer(event.dataTransfer);
    if (!candidate) {
      setMessage("Drop a JPEG, PNG, or WebP image.");
      return;
    }

    setSelectionFromFile(candidate, "drop");
  }

  function onStageActivate() {
    fileInputRef.current?.click();
  }

  function openLocalHistory(item: LocalHistoryItem) {
    cancelInFlight();
    setResult({
      jobId: item.jobId,
      status: "succeeded",
      downloadUrl: item.outputDataUrl,
      quota: {
        used: item.quotaUsed,
        remaining: item.quotaRemaining
      }
    });
    setCompareOriginalSrc(item.previewDataUrl);
    setCompareOutputSrc(item.outputDataUrl);
    setSelectedSource(item.source);
    setSelectedPreviewSrc(item.previewDataUrl);
    setSelectedFileName(item.jobId);
  }

  function onClearLocalHistory() {
    clearLocalHistory();
    setLocalHistory([]);
  }

  function resetSelection() {
    cancelInFlight();
    clearObjectPreview();
    setSelectedFile(null);
    setSelectedSource(null);
    setSelectedPreviewSrc(null);
    setSelectedFileName(null);
    setUrlInput("");
    setCompareOriginalSrc(null);
    setCompareOutputSrc(null);
    setResult(null);
    setMessage("Selection cleared.");
  }

  return (
    <div className="stack" style={{ gap: "1rem" }}>
      <div className="card stack">
        <h2 style={{ margin: 0 }}>Preview & Result</h2>
        <p className="muted" style={{ margin: 0 }}>
          One display stage for preview, processing animation, and final compare.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={onFileInputChange}
          style={{ display: "none" }}
        />

        <div
          className={`workbench-stage ${isDragOver ? "is-dragover" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
        >
          {stageOriginalSrc ? (
            <CompareReveal
              originalSrc={stageOriginalSrc}
              outputSrc={compareOutputSrc}
              isProcessing={processing}
              onStageActivate={onStageActivate}
              stageAriaLabel="Click to choose another image"
            />
          ) : (
            <button
              className="workbench-stage__placeholder"
              type="button"
              onClick={onStageActivate}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onStageActivate();
                }
              }}
              aria-label="Choose image file"
            >
              Select an image to preview here.
            </button>
          )}
        </div>

        <p className="muted" style={{ margin: 0 }}>
          {stageInputHint}
        </p>

        {result ? (
          <p className="muted" style={{ margin: 0 }}>
            Job: <code>{result.jobId}</code>
            {result.quota
              ? ` | Quota used ${result.quota.used}, remaining ${
                  result.quota.remaining < 0 ? "Unlimited" : result.quota.remaining
                }`
              : ""}
          </p>
        ) : null}

        {result?.downloadUrl ? (
          <a href={result.downloadUrl} download="processed-image.png">
            <button className="secondary">Download</button>
          </a>
        ) : null}
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Upload an image to remove the background</h2>
        <p className="muted" style={{ margin: 0 }}>
          Upload file, drag-drop, paste image, or paste URL.
        </p>

        <div
          className={`upload-dropzone ${isDragOver ? "is-dragover" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>Drop image here</p>
          <p className="muted" style={{ margin: 0 }}>
            Click the preview stage to pick file, or press Cmd+V (Ctrl+V) to paste from clipboard
          </p>
        </div>

        <div className="stack" style={{ gap: "0.35rem" }}>
          <label htmlFor="image-url">Paste Image URL</label>
          <div className="row">
            <input
              id="image-url"
              type="url"
              placeholder="https://example.com/image.jpg"
              value={urlInput}
              onChange={(event) => setSelectionFromUrl(event.target.value, "url")}
            />
          </div>
          <p className="muted" style={{ margin: 0 }}>
            URL mode uses server-side fetch and validation (JPEG/PNG/WebP, max 10 MB).
          </p>
        </div>

        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <div className="stack" style={{ gap: "0.2rem" }}>
            <p className="muted" style={{ margin: 0 }}>
              Selected source: <strong>{sourceLabel(selectedSource)}</strong>
            </p>
            <p className="muted" style={{ margin: 0, maxWidth: "36rem", wordBreak: "break-all" }}>
              {selectedFileName ?? normalizedUrl ?? "No image selected yet."}
            </p>
          </div>
          <div className="row">
            <button
              className="secondary"
              type="button"
              onClick={resetSelection}
              disabled={!selectedFile && !urlInput}
            >
              Clear
            </button>
            <button className="primary" onClick={onProcess} disabled={processing || !stageOriginalSrc}>
              {processing ? "Processing..." : "Remove Background"}
            </button>
          </div>
        </div>

        {!canProcess ? (
          <p className="muted" style={{ margin: 0 }}>
            Preview is open to everyone. <Link href="/login">Log in</Link> or{" "}
            <Link href="/register">join with invite</Link> to run background removal.
          </p>
        ) : null}

        {message ? <p className="muted">{message}</p> : null}
      </div>

      <div className="card stack">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>Local History (This Browser)</h3>
          <button className="secondary" type="button" onClick={onClearLocalHistory} disabled={!localHistory.length}>
            Clear
          </button>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Free-tier records are stored only in your browser and capped to the latest{" "}
          {LOCAL_HISTORY_MAX_ITEMS} items.
        </p>

        <div className="history-strip">
          {localHistory.length ? null : <p className="muted">No local history yet.</p>}
          {localHistory.map((item) => (
            <button
              key={item.id}
              className="history-chip"
              type="button"
              onClick={() => openLocalHistory(item)}
              title={`Open ${item.jobId}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.previewDataUrl} alt={`Result ${item.jobId}`} />
              <span className="muted">{formatDate(item.createdAt)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
