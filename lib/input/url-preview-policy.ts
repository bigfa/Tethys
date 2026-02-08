export function shouldAttemptUrlPreview(input: {
  normalizedUrl: string | null;
  lastLoadedUrl: string | null;
  lastAttemptedUrl: string | null;
}): boolean {
  if (!input.normalizedUrl) {
    return false;
  }

  if (input.normalizedUrl === input.lastLoadedUrl) {
    return false;
  }

  if (input.normalizedUrl === input.lastAttemptedUrl) {
    return false;
  }

  return true;
}
