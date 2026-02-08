type LocalHistoryPersistInput = {
  downloadUrl?: string;
  quota?: {
    used: number;
    remaining: number;
  };
};

export function shouldPersistLocalHistoryEntry(input: LocalHistoryPersistInput): boolean {
  return Boolean(input.downloadUrl);
}
