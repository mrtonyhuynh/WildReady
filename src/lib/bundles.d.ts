type Bundle = { version: string; files: Record<string, Blob>; bytes: number };
export function libraryEntry(
  key: string,
  value?: Bundle | null,
): Promise<Bundle | undefined>;
