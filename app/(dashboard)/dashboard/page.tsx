"use client";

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
  type UploadInputSource
} from "@/lib/input/normalize-image-input";
import { normalizeImageUrlInput } from "@/lib/input/url-ingest";

type ProcessResult = {
  jobId: string;
  status: string;
  downloadUrl?: string;
  quota?: {
    used: number;
    remaining: number;
  };
};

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

export default function DashboardPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);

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

  const clearObjectPreview = useCallback(() => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }, []);

  const setSelectionFromFile = useCallback((file: File, source: UploadInputSource) => {
    if (!isSupportedImageFile(file)) {
      return false;
    }

    clearObjectPreview();

    const previewUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = previewUrl;

    setSelectedFile(file);
    setSelectedSource(source);
    setSelectedPreviewSrc(previewUrl);
    setSelectedFileName(file.name);
    setMessage(`Image ready from ${sourceLabel(source)}.`);
    return true;
  }, [clearObjectPreview]);

  useEffect(() => {
    setLocalHistory(readLocalHistory());

    return () => {
      clearObjectPreview();
    };
  }, [clearObjectPreview]);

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
        clearObjectPreview();
        setUrlInput(maybeUrl);
        setSelectedSource("url");
        setSelectedPreviewSrc(maybeUrl);
        setSelectedFile(null);
        setSelectedFileName(maybeUrl);
        setMessage("Image URL pasted. Ready to process.");
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [clearObjectPreview, setSelectionFromFile]);

  async function sendProcessRequest(): Promise<{
    processed: ProcessResult;
    source: UploadInputSource;
    originalPreview: string;
  } | null> {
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

      return {
        processed: data as ProcessResult,
        source: selectedSource ?? "file",
        originalPreview: selectedPreviewSrc ?? ""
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

    return {
      processed: data as ProcessResult,
      source: "url",
      originalPreview: normalizedUrl
    };
  }

  async function onProcess() {
    setProcessing(true);
    setMessage(null);

    try {
      const payload = await sendProcessRequest();
      if (!payload) {
        setResult(null);
        return;
      }

      const { processed, source, originalPreview } = payload;

      setResult(processed);
      if (source === "url") {
        setSelectedSource("url");
        setSelectedPreviewSrc(originalPreview);
        setSelectedFile(null);
        setSelectedFileName(originalPreview);
        clearObjectPreview();
      }

      if (processed.downloadUrl) {
        setCompareOriginalSrc(originalPreview || processed.downloadUrl);
        setCompareOutputSrc(processed.downloadUrl);
      } else {
        setCompareOriginalSrc(null);
        setCompareOutputSrc(null);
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
          previewDataUrl: processed.downloadUrl,
          outputDataUrl: processed.downloadUrl,
          quotaUsed: processed.quota.used,
          quotaRemaining: processed.quota.remaining
        });
        setLocalHistory(nextHistory);
      }
    } catch {
      setMessage("Request failed.");
      setResult(null);
    } finally {
      setProcessing(false);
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

  function openLocalHistory(item: LocalHistoryItem) {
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
  }

  function onClearLocalHistory() {
    clearLocalHistory();
    setLocalHistory([]);
  }

  function resetSelection() {
    clearObjectPreview();
    setSelectedFile(null);
    setSelectedSource(null);
    setSelectedPreviewSrc(null);
    setSelectedFileName(null);
    setUrlInput("");
    setMessage("Selection cleared.");
  }

  return (
    <div className="stack" style={{ gap: "1rem" }}>
      <div className="card stack">
        <h1 style={{ margin: 0 }}>Background Removal</h1>
        <p className="muted" style={{ margin: 0 }}>
          Upload image via file picker, drag-drop, clipboard paste, or image URL.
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
            or pick a file / press Cmd+V (Ctrl+V) to paste from clipboard
          </p>
          <div className="row">
            <button className="primary" onClick={() => fileInputRef.current?.click()} type="button">
              Upload Image
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={onFileInputChange}
              style={{ display: "none" }}
            />
          </div>
        </div>

        <div className="stack" style={{ gap: "0.35rem" }}>
          <label htmlFor="image-url">Paste Image URL</label>
          <div className="row">
            <input
              id="image-url"
              type="url"
              placeholder="https://example.com/image.jpg"
              value={urlInput}
              onChange={(event) => setUrlInput(event.target.value)}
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
            <button className="primary" onClick={onProcess} disabled={processing}>
              {processing ? "Processing..." : "Remove Background"}
            </button>
          </div>
        </div>

        {message ? <p className="muted">{message}</p> : null}
      </div>

      {result ? (
        <div className="card stack">
          <h2 style={{ margin: 0 }}>Result</h2>
          <p className="muted" style={{ margin: 0 }}>
            Job: <code>{result.jobId}</code>
          </p>
          {result.quota ? (
            <p className="muted" style={{ margin: 0 }}>
              Quota: used {result.quota.used}, remaining{" "}
              {result.quota.remaining < 0 ? "Unlimited" : result.quota.remaining}
            </p>
          ) : null}

          {compareOriginalSrc && compareOutputSrc ? (
            <CompareReveal originalSrc={compareOriginalSrc} outputSrc={compareOutputSrc} />
          ) : null}

          {result.downloadUrl ? (
            <a href={result.downloadUrl} download="processed-image.png">
              <button className="secondary">Download</button>
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="card stack">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>Local History (This Browser)</h2>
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
