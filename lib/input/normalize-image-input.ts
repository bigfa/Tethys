import { SUPPORTED_MIME_TYPES } from "@/lib/images/process-image";

export type UploadInputSource = "file" | "drop" | "paste" | "url";

export function isSupportedImageFile(file: File | null | undefined): file is File {
  if (!file) {
    return false;
  }

  return SUPPORTED_MIME_TYPES.has(file.type);
}

export function firstSupportedFile(files: Iterable<File>): File | null {
  for (const file of files) {
    if (isSupportedImageFile(file)) {
      return file;
    }
  }

  return null;
}

export function fileFromDataTransfer(dataTransfer: DataTransfer | null): File | null {
  if (!dataTransfer) {
    return null;
  }

  if (dataTransfer.files?.length) {
    return firstSupportedFile(Array.from(dataTransfer.files));
  }

  const items = Array.from(dataTransfer.items ?? []);
  for (const item of items) {
    if (item.kind !== "file") {
      continue;
    }

    const file = item.getAsFile();
    if (isSupportedImageFile(file)) {
      return file;
    }
  }

  return null;
}

export function fileFromClipboardEvent(event: ClipboardEvent): File | null {
  const clipboard = event.clipboardData;
  if (!clipboard) {
    return null;
  }

  const items = Array.from(clipboard.items ?? []);
  for (const item of items) {
    if (item.kind !== "file") {
      continue;
    }

    const file = item.getAsFile();
    if (isSupportedImageFile(file)) {
      return file;
    }
  }

  return null;
}

export async function toDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }

      reject(new Error("Failed to read file as data URL."));
    };
    reader.onerror = () => {
      reject(new Error("Failed to read file as data URL."));
    };
    reader.readAsDataURL(file);
  });
}
