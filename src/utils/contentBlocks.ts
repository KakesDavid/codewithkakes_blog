import { ContentBlock, ContentBlockType } from '../types/blog';

/**
 * Generate a unique ID for content blocks
 */
export function generateBlockId(): string {
  return 'blk_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
}

/**
 * Extract YouTube Video ID from various URL formats
 * Supports:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/v/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - Direct 11-char ID
 */
export function extractYoutubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
  const match = trimmed.match(regExp);
  return match ? match[1] : null;
}

export function isYoutubeShortUrl(url: string): boolean {
  return /youtube\.com\/shorts\/[a-zA-Z0-9_-]{11}/i.test(url || '');
}

/**
 * Parse article content string into structured ContentBlock array.
 * Backwards compatible: if content is JSON blocks, parses directly;
 * if content is markdown or prose, parses into structured blocks automatically.
 */
export function parseContentToBlocks(content: string | undefined | null): ContentBlock[] {
  if (!content || !content.trim()) {
    return [
      {
        id: generateBlockId(),
        type: 'paragraph',
        text: '',
      },
    ];
  }

  const trimmed = content.trim();

  // 1. Try parsing JSON block array
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].type) {
        return parsed.map((blk) => ({
          ...blk,
          id: blk.id || generateBlockId(),
        }));
      }
    } catch {
      // Fall through to markdown parsing
    }
  }

  // 2. Parse Markdown / text into structured blocks
  const blocks: ContentBlock[] = [];
  const rawChunks = trimmed.split(/\n\n+/);

  for (const chunk of rawChunks) {
    const item = chunk.trim();
    if (!item) continue;

    // Code Block: ```lang ... ```
    if (item.startsWith('```')) {
      const lines = item.split('\n');
      const lang = lines[0].replace(/```/g, '').trim() || 'typescript';
      const codeLines = lines.slice(1);
      if (codeLines.length > 0 && codeLines[codeLines.length - 1].trim() === '```') {
        codeLines.pop();
      }
      blocks.push({
        id: generateBlockId(),
        type: 'code',
        language: lang,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Heading 1: # Heading
    if (item.startsWith('# ')) {
      blocks.push({
        id: generateBlockId(),
        type: 'heading',
        level: 1,
        text: item.replace(/^#\s+/, ''),
      });
      continue;
    }

    // Heading 2: ## Heading
    if (item.startsWith('## ')) {
      blocks.push({
        id: generateBlockId(),
        type: 'heading',
        level: 2,
        text: item.replace(/^##\s+/, ''),
      });
      continue;
    }

    // Heading 3: ### Heading
    if (item.startsWith('### ')) {
      blocks.push({
        id: generateBlockId(),
        type: 'heading',
        level: 3,
        text: item.replace(/^###\s+/, ''),
      });
      continue;
    }

    // Image: ![alt](url "caption")
    const imgMatch = item.match(/^!\[(.*?)\]\((.*?)(?:\s+"(.*?)")?\)$/);
    if (imgMatch) {
      blocks.push({
        id: generateBlockId(),
        type: 'image',
        alt: imgMatch[1] || 'Article image',
        url: imgMatch[2],
        caption: imgMatch[3] || undefined,
      });
      continue;
    }

    // YouTube URL or Video notation with caption:
    // e.g. https://www.youtube.com/watch?v=... "Caption" or [Caption](https://www.youtube.com/...)
    const ytId = extractYoutubeId(item);
    if (ytId && (item.includes('youtube.com') || item.includes('youtu.be'))) {
      let caption: string | undefined = undefined;
      let rawUrl = item;

      // Check if formatted as [Title](url)
      const mdLinkMatch = item.match(/^\[(.*?)\]\((.*?)\)$/);
      if (mdLinkMatch) {
        caption = mdLinkMatch[1].trim();
        rawUrl = mdLinkMatch[2].trim();
      } else {
        // Check if formatted as url "Caption"
        const quotedMatch = item.match(/^(\S+)\s+"(.*)"$/);
        if (quotedMatch) {
          rawUrl = quotedMatch[1].trim();
          caption = quotedMatch[2].trim();
        } else if (item.includes('\n')) {
          const lines = item.split('\n').map((l) => l.trim()).filter(Boolean);
          const foundUrl = lines.find((l) => extractYoutubeId(l));
          const textLine = lines.find((l) => !extractYoutubeId(l));
          if (foundUrl) rawUrl = foundUrl;
          if (textLine) {
            caption = textLine.replace(/^(?:Video|Watch|Tutorial|Walkthrough):\s*/i, '').trim();
          }
        }
      }

      blocks.push({
        id: generateBlockId(),
        type: 'youtube',
        url: rawUrl,
        videoId: ytId,
        caption: caption || undefined,
      });
      continue;
    }

    // Blockquote: > text
    if (item.startsWith('> ')) {
      const quoteLines = item
        .split('\n')
        .map((l) => l.replace(/^>\s*/, ''))
        .join(' ');
      blocks.push({
        id: generateBlockId(),
        type: 'quote',
        text: quoteLines,
      });
      continue;
    }

    // Unordered List: - item or * item
    if (item.startsWith('- ') || item.startsWith('* ')) {
      const items = item
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.startsWith('- ') || l.startsWith('* '))
        .map((l) => l.replace(/^[-*]\s+/, ''));
      blocks.push({
        id: generateBlockId(),
        type: 'list',
        ordered: false,
        items,
      });
      continue;
    }

    // Ordered List: 1. item
    if (/^\d+\.\s/.test(item)) {
      const items = item
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => /^\d+\.\s/.test(l))
        .map((l) => l.replace(/^\d+\.\s+/, ''));
      blocks.push({
        id: generateBlockId(),
        type: 'list',
        ordered: true,
        items,
      });
      continue;
    }

    // Standard Paragraph
    blocks.push({
      id: generateBlockId(),
      type: 'paragraph',
      text: item,
    });
  }

  return blocks.length > 0
    ? blocks
    : [
        {
          id: generateBlockId(),
          type: 'paragraph',
          text: '',
        },
      ];
}

/**
 * Serialize blocks to JSON string for persistent storage
 */
export function serializeBlocksToContent(blocks: ContentBlock[]): string {
  return JSON.stringify(blocks);
}

/**
 * Create a new default block of specified type
 */
export function createDefaultBlock(type: ContentBlockType): ContentBlock {
  const id = generateBlockId();
  switch (type) {
    case 'paragraph':
      return { id, type: 'paragraph', text: '' };
    case 'heading':
      return { id, type: 'heading', level: 2, text: '' };
    case 'image':
      return { id, type: 'image', url: '', alt: '', caption: '' };
    case 'youtube':
      return { id, type: 'youtube', url: '', videoId: '', caption: '' };
    case 'code':
      return { id, type: 'code', language: 'typescript', code: '' };
    case 'quote':
      return { id, type: 'quote', text: '', author: '' };
    case 'list':
      return { id, type: 'list', ordered: false, items: [''] };
    default:
      return { id, type: 'paragraph', text: '' };
  }
}
