import { addHistoryItem, listHistory, softDeleteHistoryItem } from "@/lib/store/memory-store";

export function createHistoryItem(input: {
  userId: string;
  jobId: string;
  originalKey: string;
  outputKey: string;
}) {
  return addHistoryItem(input);
}

export function listHistoryItems(userId: string, limit: number, cursor?: string | null) {
  return listHistory(userId, limit, cursor);
}

export function deleteHistoryItem(userId: string, itemId: string) {
  return softDeleteHistoryItem(userId, itemId);
}
