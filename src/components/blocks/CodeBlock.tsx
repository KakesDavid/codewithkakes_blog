import React, { useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';
import { CodeBlockData } from '../../types/blog';

interface CodeBlockProps {
  block: CodeBlockData;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ block }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!block.code) return;
    navigator.clipboard.writeText(block.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const language = block.language || 'typescript';

  return (
    <div className="my-5 sm:my-6 rounded-xl bg-slate-900 dark:bg-black border border-slate-800 dark:border-neutral-900 overflow-hidden shadow-xs w-full max-w-full">
      {/* Code Header bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800/70 dark:bg-neutral-950 border-b border-slate-800 dark:border-neutral-900 text-xs">
        <div className="flex items-center gap-2 text-slate-300 dark:text-neutral-300">
          <Terminal className="w-3.5 h-3.5 text-blue-400 dark:text-red-500" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400 dark:text-neutral-400">
            {language}
          </span>
        </div>

        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium transition-colors cursor-pointer"
          title="Copy snippet"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-slate-400" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code block body */}
      <div className="p-4 overflow-x-auto max-w-full">
        <pre className="font-mono text-xs sm:text-sm text-emerald-300 dark:text-emerald-400 leading-relaxed whitespace-pre overflow-x-auto">
          <code>{block.code}</code>
        </pre>
      </div>
    </div>
  );
};
