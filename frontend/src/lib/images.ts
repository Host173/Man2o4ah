/**
 * Image rules from GEN-08. They mirror backend/src/modules/storage/image-rules.ts
 * (images.test.ts fails when the two drift). The server still validates everything;
 * these checks only give feedback before an upload the server would reject anyway.
 */
export const IMAGE_RULES = {
  types: ['image/jpeg', 'image/png'],
  extensions: ['.jpg', '.jpeg', '.png'],
  maxBytes: 5 * 1024 * 1024,
  maxPerItem: 5,
  maxLogo: 1,
} as const;

/** "512 B", "1.5 KB", "5.0 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function hasAllowedExtension(name: string): boolean {
  const lower = name.toLowerCase();
  return IMAGE_RULES.extensions.some((extension) => lower.endsWith(extension));
}

/** The message to show for a file the server would reject, or null when it is fine. */
export function validateImageFile(file: File): string | null {
  const type = file.type as (typeof IMAGE_RULES.types)[number];
  if (!IMAGE_RULES.types.includes(type) || !hasAllowedExtension(file.name)) {
    return `${file.name} isn't a JPG or PNG image.`;
  }
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > IMAGE_RULES.maxBytes) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `${file.name} is ${mb} MB; images can be at most 5 MB.`;
  }
  return null;
}
