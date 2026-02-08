import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import {
  addHistoryItem,
  getHistoryItemById,
  listHistory,
  softDeleteHistoryItem
} from "@/lib/store/store";

type StoreHistoryObjectsInput = {
  userId: string;
  jobId: string;
  original: {
    bytes: Uint8Array;
    mime: string;
  };
  output: {
    bytes: Uint8Array;
    mime: string;
  };
};

function extensionFromMime(mime: string): string {
  if (mime === "image/png") {
    return "png";
  }
  if (mime === "image/webp") {
    return "webp";
  }
  return "jpg";
}

export async function storeHistoryObjects(input: StoreHistoryObjectsInput): Promise<{
  originalKey: string;
  outputKey: string;
}> {
  const env = getCloudflareEnvBindings();
  const originalExt = extensionFromMime(input.original.mime);
  const outputExt = extensionFromMime(input.output.mime);

  const originalKey = `users/${input.userId}/jobs/${input.jobId}/original.${originalExt}`;
  const outputKey = `users/${input.userId}/jobs/${input.jobId}/output.${outputExt}`;

  if (!env.HISTORY) {
    const originalDataUrl = `data:${input.original.mime};base64,${Buffer.from(input.original.bytes).toString("base64")}`;
    const outputDataUrl = `data:${input.output.mime};base64,${Buffer.from(input.output.bytes).toString("base64")}`;
    return {
      originalKey: originalDataUrl,
      outputKey: outputDataUrl
    };
  }

  await env.HISTORY.put(originalKey, input.original.bytes, {
    httpMetadata: {
      contentType: input.original.mime
    }
  });

  await env.HISTORY.put(outputKey, input.output.bytes, {
    httpMetadata: {
      contentType: input.output.mime
    }
  });

  return {
    originalKey,
    outputKey
  };
}

async function readHistoryObject(objectKey: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  if (objectKey.startsWith("data:")) {
    const match = objectKey.match(/^data:([^;]+);base64,(.*)$/);
    if (!match) {
      return null;
    }

    return {
      contentType: match[1],
      bytes: Buffer.from(match[2], "base64")
    };
  }

  const env = getCloudflareEnvBindings();
  if (!env.HISTORY) {
    return null;
  }

  const object = await env.HISTORY.get(objectKey);
  if (!object) {
    return null;
  }

  return {
    bytes: new Uint8Array(await object.arrayBuffer()),
    contentType: object.httpMetadata?.contentType ?? "application/octet-stream"
  };
}

export async function readHistoryOutput(
  outputKey: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  return readHistoryObject(outputKey);
}

export async function readHistoryOriginal(
  originalKey: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  return readHistoryObject(originalKey);
}

export async function removeHistoryObjects(input: {
  originalKey: string;
  outputKey: string;
}): Promise<void> {
  const env = getCloudflareEnvBindings();
  if (!env.HISTORY) {
    return;
  }

  await Promise.all([env.HISTORY.delete(input.originalKey), env.HISTORY.delete(input.outputKey)]);
}

export async function createHistoryItem(input: {
  userId: string;
  jobId: string;
  originalKey: string;
  outputKey: string;
}) {
  return addHistoryItem(input);
}

export async function listHistoryItems(userId: string, limit: number, cursor?: string | null) {
  return listHistory(userId, limit, cursor);
}

export async function getHistoryItem(userId: string, itemId: string) {
  return getHistoryItemById(userId, itemId);
}

export async function deleteHistoryItem(userId: string, itemId: string) {
  const item = await getHistoryItemById(userId, itemId);
  if (!item) {
    return false;
  }

  const deleted = await softDeleteHistoryItem(userId, itemId);
  if (!deleted) {
    return false;
  }

  await removeHistoryObjects({
    originalKey: item.originalKey,
    outputKey: item.outputKey
  });

  return true;
}
