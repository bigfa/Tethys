export type ProcessImageQueueMessage = {
  kind: "image.process";
  jobId: string;
  userId: string;
  inputKey: string;
  inputMime: string;
  inputSizeBytes: number;
  softQueued?: boolean;
  requestedAt: string;
};

export type MagicLinkEmailQueueMessage = {
  kind: "email.magic_link";
  toEmail: string;
  magicLink: string | null;
  expiryMinutes: number;
  noop: boolean;
  requestedAt: string;
};

export type TethysQueueMessage = ProcessImageQueueMessage | MagicLinkEmailQueueMessage;

export function isProcessImageQueueMessage(value: unknown): value is ProcessImageQueueMessage {
  if (!value || typeof value !== "object") {
    return false;
  }

  const input = value as Partial<ProcessImageQueueMessage>;
  return (
    input.kind === "image.process" &&
    typeof input.jobId === "string" &&
    typeof input.userId === "string" &&
    typeof input.inputKey === "string" &&
    typeof input.inputMime === "string" &&
    typeof input.inputSizeBytes === "number" &&
    (typeof input.softQueued === "boolean" || typeof input.softQueued === "undefined") &&
    typeof input.requestedAt === "string"
  );
}

export function isMagicLinkEmailQueueMessage(value: unknown): value is MagicLinkEmailQueueMessage {
  if (!value || typeof value !== "object") {
    return false;
  }

  const input = value as Partial<MagicLinkEmailQueueMessage>;
  return (
    input.kind === "email.magic_link" &&
    typeof input.toEmail === "string" &&
    (typeof input.magicLink === "string" || input.magicLink === null) &&
    typeof input.expiryMinutes === "number" &&
    typeof input.noop === "boolean" &&
    typeof input.requestedAt === "string"
  );
}
