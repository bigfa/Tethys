import type { ReactNode } from "react";

type StageToolbarState = "empty" | "preview" | "processing" | "result";

type StageToolbarProps = {
  state: StageToolbarState;
  canProcess: boolean;
  isBusy: boolean;
  hasUrlInputOpen: boolean;
  onSelectImage: () => void;
  onProcess: () => void;
  onDownload: () => void;
  onToggleUrlInput: () => void;
  processLabel?: string;
  downloadLabel?: string;
  authPrompt?: ReactNode;
};

export function StageToolbar({
  state,
  canProcess,
  isBusy,
  hasUrlInputOpen,
  onSelectImage,
  onProcess,
  onDownload,
  onToggleUrlInput,
  processLabel = "Remove background",
  downloadLabel = "Download",
  authPrompt
}: StageToolbarProps) {
  return (
    <div className="stage-toolbar-wrap">
      <div className="stage-toolbar" role="toolbar" aria-label="Image actions">
        {state === "empty" ? (
          <>
            <button className="primary" type="button" onClick={onSelectImage}>
              Select image
            </button>
            <button className="secondary" type="button" onClick={onToggleUrlInput}>
              {hasUrlInputOpen ? "Hide URL" : "Paste URL"}
            </button>
          </>
        ) : null}

        {state === "preview" ? (
          <>
            <button className="secondary" type="button" onClick={onSelectImage} disabled={isBusy}>
              Change image
            </button>
            <button className="primary" type="button" onClick={onProcess} disabled={!canProcess || isBusy}>
              {isBusy ? "Processing..." : processLabel}
            </button>
            <button className="secondary" type="button" onClick={onToggleUrlInput} disabled={isBusy}>
              {hasUrlInputOpen ? "Hide URL" : "Paste URL"}
            </button>
          </>
        ) : null}

        {state === "processing" ? (
          <button className="secondary" type="button" disabled>
            Processing...
          </button>
        ) : null}

        {state === "result" ? (
          <>
            <button className="secondary" type="button" onClick={onSelectImage} disabled={isBusy}>
              Change image
            </button>
            <button className="primary" type="button" onClick={onProcess} disabled={!canProcess || isBusy}>
              {isBusy ? "Processing..." : "Reprocess"}
            </button>
            <button className="secondary" type="button" onClick={onDownload} disabled={isBusy}>
              {downloadLabel}
            </button>
          </>
        ) : null}
      </div>

      {!canProcess && state !== "empty" ? <p className="stage-toolbar__hint">{authPrompt}</p> : null}
    </div>
  );
}
