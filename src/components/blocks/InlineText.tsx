import React from 'react';

interface InlineTextProps {
  text: string;
}

export const InlineText: React.FC<InlineTextProps> = ({ text }) => {
  if (!text) return null;

  // Escape angle brackets to prevent raw HTML execution
  const safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const tokens: React.ReactNode[] = [];
  let remaining = safeText;
  let key = 0;

  while (remaining.length > 0) {
    // 1. Inline Code: `code`
    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      tokens.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-neutral-900 text-blue-600 dark:text-red-400 font-mono text-[0.88em] border border-slate-200/60 dark:border-neutral-800"
        >
          {codeMatch[1]}
        </code>
      );
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // 2. Bold: **text** or __text__
    const boldMatch = remaining.match(/^(\*\*|__)(.*?)\1/);
    if (boldMatch) {
      tokens.push(
        <strong key={key++} className="font-bold text-slate-900 dark:text-white">
          {boldMatch[2]}
        </strong>
      );
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // 3. Italic: *text* or _text_
    const italicMatch = remaining.match(/^(\*|_)(.*?)\1/);
    if (italicMatch) {
      tokens.push(
        <em key={key++} className="italic text-slate-800 dark:text-neutral-200">
          {italicMatch[2]}
        </em>
      );
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // 4. Links: [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      const url = linkMatch[2];
      const isSafeUrl = /^(https?:\/\/|\/|mailto:)/i.test(url);
      tokens.push(
        isSafeUrl ? (
          <a
            key={key++}
            href={url}
            target={url.startsWith('http') ? '_blank' : undefined}
            rel="noreferrer"
            className="text-blue-600 dark:text-red-500 font-medium underline underline-offset-2 hover:text-blue-700 dark:hover:text-red-400 transition-colors"
          >
            {linkMatch[1]}
          </a>
        ) : (
          <React.Fragment key={key++}>{linkMatch[1]}</React.Fragment>
        )
      );
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // Next delimiter
    const nextSpecial = remaining.search(/[`*_\[]/);
    if (nextSpecial === -1) {
      tokens.push(<React.Fragment key={key++}>{remaining}</React.Fragment>);
      break;
    } else if (nextSpecial === 0) {
      tokens.push(<React.Fragment key={key++}>{remaining[0]}</React.Fragment>);
      remaining = remaining.slice(1);
    } else {
      tokens.push(<React.Fragment key={key++}>{remaining.slice(0, nextSpecial)}</React.Fragment>);
      remaining = remaining.slice(nextSpecial);
    }
  }

  return <>{tokens}</>;
};
