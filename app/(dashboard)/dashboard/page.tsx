"use client";

import { useState } from "react";

type ProcessResult = {
  jobId: string;
  status: string;
  downloadUrl?: string;
  quota?: {
    used: number;
    remaining: number;
  };
};

export default function DashboardPage() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  async function onProcess() {
    if (!file) {
      setMessage("Select an image first.");
      return;
    }

    setProcessing(true);
    setMessage(null);

    const formData = new FormData();
    formData.set("image", file);

    try {
      const response = await fetch("/api/images/process", {
        method: "POST",
        body: formData
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error?.message ?? "Processing failed.");
        setResult(null);
        return;
      }

      setResult(data);
    } catch {
      setMessage("Request failed.");
      setResult(null);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <>
      <div className="card stack">
        <h1 style={{ margin: 0 }}>Background Removal</h1>
        <p className="muted" style={{ margin: 0 }}>
          Upload an image to remove its background.
        </p>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <button className="primary" onClick={onProcess} disabled={processing}>
          {processing ? "Processing..." : "Process Image"}
        </button>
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
          {result.downloadUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="preview" src={result.downloadUrl} alt="Processed output" />
              <a href={result.downloadUrl} download="processed-image.png">
                <button className="secondary">Download</button>
              </a>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
