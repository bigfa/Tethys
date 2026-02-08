import { getCloudflareEnvBindings } from "@/lib/cloudflare";

function extensionFromMime(mime: string): string {
  if (mime === "image/png") {
    return "png";
  }

  if (mime === "image/webp") {
    return "webp";
  }

  return "jpg";
}

export function getQueuedInputKey(userId: string, jobId: string, mime: string): string {
  const extension = extensionFromMime(mime);
  return `queue/jobs/${userId}/${jobId}/input.${extension}`;
}

export function getQueuedOutputKey(userId: string, jobId: string, mime = "image/png"): string {
  const extension = extensionFromMime(mime);
  return `queue/jobs/${userId}/${jobId}/output.${extension}`;
}

export async function storeQueuedInput(input: {
  userId: string;
  jobId: string;
  bytes: Uint8Array;
  mime: string;
}): Promise<string | null> {
  const env = getCloudflareEnvBindings();
  if (!env.HISTORY) {
    return null;
  }

  const key = getQueuedInputKey(input.userId, input.jobId, input.mime);
  await env.HISTORY.put(key, input.bytes, {
    httpMetadata: {
      contentType: input.mime
    }
  });

  return key;
}

export async function readQueuedObject(
  key: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const env = getCloudflareEnvBindings();
  if (!env.HISTORY) {
    return null;
  }

  const object = await env.HISTORY.get(key);
  if (!object) {
    return null;
  }

  return {
    bytes: new Uint8Array(await object.arrayBuffer()),
    contentType: object.httpMetadata?.contentType ?? "application/octet-stream"
  };
}

export async function storeQueuedOutput(input: {
  userId: string;
  jobId: string;
  bytes: Uint8Array;
  mime: string;
}): Promise<string | null> {
  const env = getCloudflareEnvBindings();
  if (!env.HISTORY) {
    return null;
  }

  const key = getQueuedOutputKey(input.userId, input.jobId, input.mime);
  await env.HISTORY.put(key, input.bytes, {
    httpMetadata: {
      contentType: input.mime
    }
  });

  return key;
}

export async function removeQueuedObject(key: string): Promise<void> {
  const env = getCloudflareEnvBindings();
  if (!env.HISTORY) {
    return;
  }

  await env.HISTORY.delete(key);
}
