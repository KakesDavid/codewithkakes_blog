/**
 * Inline formatting syntax used by the article editor and renderer.
 *
 *   **bold**            *italic*            ++underline++
 *   ~~strikethrough~~   ==highlight==       `inline code`
 *   [link text](https://url)
 *   [[Button label](https://url)]           -> call-to-action button ("Read the full story")
 *   {red}coloured text{/red}                -> brand colour from TEXT_COLORS
 */

export const TEXT_COLORS = {
  red: { label: 'Brand red', light: '#dc2626', dark: '#f87171' },
  blue: { label: 'Blue', light: '#2563eb', dark: '#60a5fa' },
  green: { label: 'Green', light: '#16a34a', dark: '#4ade80' },
  amber: { label: 'Amber', light: '#b45309', dark: '#fbbf24' },
  purple: { label: 'Purple', light: '#7c3aed', dark: '#a78bfa' },
  gray: { label: 'Muted gray', light: '#64748b', dark: '#94a3b8' },
} as const;

export type TextColor = keyof typeof TEXT_COLORS;

export function isSafeUrl(url: string): boolean {
  return /^(https?:\/\/|\/(?!\/)|mailto:|#)/i.test(url.trim());
}

/** Remove all inline formatting markers and return plain readable text. */
export function stripInlineFormatting(text: string): string {
  if (!text) return '';
  return text
    .replace(/\[\[([^\]]+)\]\(([^)]+)\)\]/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\{(red|blue|green|amber|purple|gray)\}([\s\S]*?)\{\/\1\}/g, '$2')
    .replace(/\*\*([\s\S]+?)\*\*/g, '$1')
    .replace(/\+\+([\s\S]+?)\+\+/g, '$1')
    .replace(/~~([\s\S]+?)~~/g, '$1')
    .replace(/==([\s\S]+?)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|[\s(])\*(\S[\s\S]*?)\*(?=[\s).,!?:;]|$)/g, '$1$2')
    .replace(/(^|[\s(])_(\S[\s\S]*?)_(?=[\s).,!?:;]|$)/g, '$1$2');
}
