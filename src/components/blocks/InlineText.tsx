import React from 'react';
import { TEXT_COLORS, TextColor, isSafeUrl } from '../../utils/inlineFormat';

interface InlineTextProps {
  text: string;
}

type Rule = {
  re: RegExp;
  render: (m: RegExpMatchArray, key: number) => React.ReactNode;
};

const linkProps = (url: string) =>
  url.startsWith('http')
    ? { target: '_blank', rel: 'noopener noreferrer' }
    : {};

// Order matters: longer / more specific markers first.
const RULES: Rule[] = [
  {
    re: /^`([^`]+)`/,
    render: (m, k) => (
      <code
        key={k}
        className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-neutral-900 text-red-700 dark:text-red-400 font-mono text-[0.86em] border border-slate-200/70 dark:border-neutral-800"
      >
        {m[1]}
      </code>
    ),
  },
  {
    // Call-to-action button: [[Read the full story](https://...)]
    re: /^\[\[([^\]]+)\]\(([^)\s]+)\)\]/,
    render: (m, k) => {
      const url = m[2];
      if (!isSafeUrl(url)) return <React.Fragment key={k}>{m[1]}</React.Fragment>;
      return (
        <a
          key={k}
          href={url}
          {...linkProps(url)}
          className="not-prose inline-flex items-center gap-1.5 my-1 px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-[15px] font-semibold no-underline shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black"
        >
          <span>{m[1]}</span>
          <span aria-hidden="true">→</span>
        </a>
      );
    },
  },
  {
    re: /^\[([^\]]+)\]\(([^)\s]+)\)/,
    render: (m, k) => {
      const url = m[2];
      if (!isSafeUrl(url)) return <React.Fragment key={k}>{m[1]}</React.Fragment>;
      return (
        <a
          key={k}
          href={url}
          {...linkProps(url)}
          className="text-red-600 dark:text-red-400 font-medium underline decoration-red-600/30 decoration-2 underline-offset-[3px] hover:decoration-red-600 dark:hover:decoration-red-400 transition-colors"
        >
          <InlineText text={m[1]} />
        </a>
      );
    },
  },
  {
    re: /^\{(red|blue|green|amber|purple|gray)\}([\s\S]*?)\{\/\1\}/,
    render: (m, k) => {
      const c = TEXT_COLORS[m[1] as TextColor];
      return (
        <span
          key={k}
          className="[color:var(--c-light)] dark:[color:var(--c-dark)]"
          style={{ ['--c-light' as any]: c.light, ['--c-dark' as any]: c.dark }}
        >
          <InlineText text={m[2]} />
        </span>
      );
    },
  },
  {
    re: /^\*\*([\s\S]+?)\*\*/,
    render: (m, k) => (
      <strong key={k} className="font-semibold text-slate-900 dark:text-white">
        <InlineText text={m[1]} />
      </strong>
    ),
  },
  {
    re: /^\+\+([\s\S]+?)\+\+/,
    render: (m, k) => (
      <span key={k} className="underline decoration-1 underline-offset-[3px]">
        <InlineText text={m[1]} />
      </span>
    ),
  },
  {
    re: /^~~([\s\S]+?)~~/,
    render: (m, k) => (
      <s key={k} className="text-slate-500 dark:text-neutral-500">
        <InlineText text={m[1]} />
      </s>
    ),
  },
  {
    re: /^==([\s\S]+?)==/,
    render: (m, k) => (
      <mark key={k} className="bg-amber-100 dark:bg-amber-500/20 text-inherit rounded px-0.5">
        <InlineText text={m[1]} />
      </mark>
    ),
  },
  {
    // *italic* — must start with a non-space so "2 * 3 * 4" is left alone
    re: /^\*(\S(?:[\s\S]*?\S)?)\*/,
    render: (m, k) => (
      <em key={k} className="italic">
        <InlineText text={m[1]} />
      </em>
    ),
  },
];

const SPECIAL = /[`[{*+~=_]/;

/**
 * Renders inline formatting safely. Text is never injected as HTML — React escapes it —
 * so authors can type characters like < and & freely.
 */
export const InlineText: React.FC<InlineTextProps> = ({ text }) => {
  if (!text) return null;

  const out: React.ReactNode[] = [];
  let remaining = text;
  let buffer = '';
  let key = 0;
  let prevChar = '';

  const flush = () => {
    if (buffer) {
      out.push(<React.Fragment key={key++}>{buffer}</React.Fragment>);
      buffer = '';
    }
  };

  while (remaining.length > 0) {
    let matched = false;
    if (SPECIAL.test(remaining[0])) {
      // _italic_ only at a word boundary so snake_case_names stay intact
      if (remaining[0] === '_' && !/\w/.test(prevChar)) {
        const m = remaining.match(/^_(\S(?:[^_]*?\S)?)_(?!\w)/);
        if (m) {
          flush();
          out.push(
            <em key={key++} className="italic">
              <InlineText text={m[1]} />
            </em>
          );
          remaining = remaining.slice(m[0].length);
          prevChar = '_';
          continue;
        }
      }
      for (const rule of RULES) {
        const m = remaining.match(rule.re);
        if (m) {
          flush();
          out.push(rule.render(m, key++));
          remaining = remaining.slice(m[0].length);
          prevChar = m[0][m[0].length - 1];
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      prevChar = remaining[0];
      buffer += remaining[0];
      remaining = remaining.slice(1);
    }
  }
  flush();

  return <>{out}</>;
};
