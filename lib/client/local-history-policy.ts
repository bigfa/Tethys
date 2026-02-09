type LocalHistoryPersistInput = {
  downloadUrl?: string;
};

export function shouldPersistLocalHistoryEntry(input: LocalHistoryPersistInput): boolean {
  return Boolean(input.downloadUrl);
}
