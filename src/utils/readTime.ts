/**
 * Computes human-accurate reading time from text content or structured blocks.
 * Standard adult reading speed is ~200-220 words per minute.
 */
export function calculateReadingTime(
  content: string | undefined | null,
  blocks?: any[] | null
): string {
  let totalText = '';

  if (content && typeof content === 'string') {
    totalText += ' ' + content;
  }

  if (blocks && Array.isArray(blocks)) {
    for (const block of blocks) {
      if (!block) continue;
      if (block.text) totalText += ' ' + block.text;
      if (block.code) totalText += ' ' + block.code;
      if (block.caption) totalText += ' ' + block.caption;
      if (Array.isArray(block.items)) {
        totalText += ' ' + block.items.join(' ');
      }
    }
  }

  const words = totalText
    .trim()
    .replace(/[#*`_~>\-[\]()!]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);

  const wordCount = words.length;

  if (wordCount === 0) {
    return '1 min read';
  }

  // 200 words per minute average reading rate
  const minutes = Math.max(1, Math.round(wordCount / 200));
  return `${minutes} min read`;
}
