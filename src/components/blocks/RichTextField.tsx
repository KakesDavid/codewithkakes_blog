import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  Code,
  Link as LinkIcon,
  MousePointerClick,
  CaseUpper,
  Palette,
  RemoveFormatting,
  Eye,
  EyeOff,
  Check,
  X,
} from 'lucide-react';
import { InlineText } from './InlineText';
import { TEXT_COLORS, TextColor, isSafeUrl, stripInlineFormatting } from '../../utils/inlineFormat';

interface RichTextFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  /** Render as a single-line input (headings). */
  singleLine?: boolean;
  /** Limit the toolbar to a smaller set of tools (headings / quotes). */
  compact?: boolean;
  textClassName?: string;
  ariaLabel?: string;
}

type LinkMode = null | 'link' | 'button';

/**
 * A text field with a real formatting toolbar: select some words, then press a button
 * (or Ctrl/Cmd+B, I, U, K) and the selection itself gets formatted — no placeholder text.
 */
export const RichTextField: React.FC<RichTextFieldProps> = ({
  value,
  onChange,
  placeholder,
  rows = 4,
  singleLine = false,
  compact = false,
  textClassName = '',
  ariaLabel,
}) => {
  const fieldRef = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const pendingSelection = useRef<[number, number] | null>(null);
  const savedSelection = useRef<[number, number]>([0, 0]);
  const [showPreview, setShowPreview] = useState(!singleLine);
  const [colorOpen, setColorOpen] = useState(false);
  const [linkMode, setLinkMode] = useState<LinkMode>(null);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  // Restore the caret/selection after React re-renders the new value
  useEffect(() => {
    if (pendingSelection.current && fieldRef.current) {
      const [s, e] = pendingSelection.current;
      fieldRef.current.focus();
      fieldRef.current.setSelectionRange(s, e);
      pendingSelection.current = null;
    }
  }, [value]);

  // Auto-grow the textarea so long paragraphs are readable while editing
  useEffect(() => {
    const el = fieldRef.current;
    if (!el || singleLine) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 640)}px`;
  }, [value, singleLine]);

  const getSelection = (): [number, number] => {
    const el = fieldRef.current;
    if (!el) return [value.length, value.length];
    return [el.selectionStart ?? value.length, el.selectionEnd ?? value.length];
  };

  const replaceRange = (start: number, end: number, insert: string, selStart: number, selEnd: number) => {
    pendingSelection.current = [selStart, selEnd];
    onChange(value.slice(0, start) + insert + value.slice(end));
  };

  /** Wrap the selection in markers; toggles off if it is already wrapped. */
  const wrap = (open: string, close = open, fallback = 'text') => {
    let [s, e] = getSelection();
    // Trim surrounding spaces from the selection so "**word **" never happens
    while (s < e && value[s] === ' ') s++;
    while (e > s && value[e - 1] === ' ') e--;
    const selected = value.slice(s, e);

    // Toggle off: markers right outside the selection
    if (value.slice(s - open.length, s) === open && value.slice(e, e + close.length) === close) {
      replaceRange(s - open.length, e + close.length, selected, s - open.length, e - open.length);
      return;
    }
    // Toggle off: markers inside the selection
    if (selected.startsWith(open) && selected.endsWith(close) && selected.length >= open.length + close.length) {
      const inner = selected.slice(open.length, selected.length - close.length);
      replaceRange(s, e, inner, s, s + inner.length);
      return;
    }
    const inner = selected || fallback;
    replaceRange(s, e, `${open}${inner}${close}`, s + open.length, s + open.length + inner.length);
  };

  const toUpper = () => {
    const [s, e] = getSelection();
    if (s === e) return;
    const selected = value.slice(s, e);
    const upper = selected.toUpperCase();
    // Second press restores sentence case
    const next = selected === upper ? selected.charAt(0) + selected.slice(1).toLowerCase() : upper;
    replaceRange(s, e, next, s, e);
  };

  const clearFormatting = () => {
    const [s, e] = getSelection();
    if (s === e) {
      const plain = stripInlineFormatting(value);
      pendingSelection.current = [plain.length, plain.length];
      onChange(plain);
      return;
    }
    const plain = stripInlineFormatting(value.slice(s, e));
    replaceRange(s, e, plain, s, s + plain.length);
  };

  const applyColor = (color: TextColor) => {
    setColorOpen(false);
    wrap(`{${color}}`, `{/${color}}`);
  };

  const openLinkForm = (mode: Exclude<LinkMode, null>) => {
    const [s, e] = getSelection();
    savedSelection.current = [s, e];
    const selected = value.slice(s, e).trim();
    setLinkLabel(selected || (mode === 'button' ? 'Read the full story' : ''));
    setLinkUrl('https://');
    setLinkError('');
    setColorOpen(false);
    setLinkMode(mode);
  };

  const submitLink = () => {
    const url = linkUrl.trim();
    const label = linkLabel.trim().replace(/[[\]]/g, '');
    if (!label) return setLinkError('Add the text readers will see.');
    if (!isSafeUrl(url) || url === 'https://') return setLinkError('Enter a full link starting with https:// or /');
    const [s, e] = savedSelection.current;
    const md = linkMode === 'button' ? `[[${label}](${url})]` : `[${label}](${url})`;
    // Buttons sit on their own line so they never break mid-sentence
    const insert = linkMode === 'button' && s > 0 && value[s - 1] !== '\n' ? `\n${md}` : md;
    setLinkMode(null);
    replaceRange(s, e, insert, s + insert.length, s + insert.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); wrap('**'); }
    else if (k === 'i') { e.preventDefault(); wrap('*'); }
    else if (k === 'u') { e.preventDefault(); wrap('++'); }
    else if (k === 'k') { e.preventDefault(); openLinkForm('link'); }
  };

  const Tool: React.FC<{ label: string; onClick: () => void; children: React.ReactNode; active?: boolean }> = ({
    label,
    onClick,
    children,
    active,
  }) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      // Keep focus (and the selection) in the text field
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`inline-flex items-center justify-center h-8 min-w-8 px-1.5 rounded-md text-slate-600 dark:text-neutral-300 hover:bg-white hover:text-slate-900 hover:shadow-2xs dark:hover:bg-neutral-800 dark:hover:text-white active:scale-95 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 cursor-pointer ${
        active ? 'bg-white text-red-600 shadow-2xs dark:bg-neutral-800 dark:text-red-400' : ''
      }`}
    >
      {children}
    </button>
  );

  const Divider = () => <span className="w-px h-5 bg-slate-200 dark:bg-neutral-800 mx-0.5" aria-hidden="true" />;
  const icon = 'w-4 h-4';

  const fieldClass = `w-full px-3.5 py-3 text-[15px] leading-relaxed rounded-b-lg border-0 bg-white dark:bg-neutral-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none resize-none ${textClassName}`;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-neutral-800 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-500/15 transition">
      {/* Toolbar */}
      <div className="relative flex flex-wrap items-center gap-0.5 px-1.5 py-1 rounded-t-lg bg-slate-50 dark:bg-neutral-900 border-b border-slate-200 dark:border-neutral-800">
        <Tool label="Bold (Ctrl+B)" onClick={() => wrap('**')}><Bold className={icon} /></Tool>
        <Tool label="Italic (Ctrl+I)" onClick={() => wrap('*')}><Italic className={icon} /></Tool>
        <Tool label="Underline (Ctrl+U)" onClick={() => wrap('++')}><Underline className={icon} /></Tool>
        {!compact && <Tool label="Strikethrough" onClick={() => wrap('~~')}><Strikethrough className={icon} /></Tool>}
        <Tool label="UPPERCASE selected text" onClick={toUpper}><CaseUpper className={icon} /></Tool>
        <Divider />
        <div className="relative">
          <Tool label="Text colour" onClick={() => { setLinkMode(null); setColorOpen((o) => !o); }} active={colorOpen}>
            <Palette className={icon} />
          </Tool>
          {colorOpen && (
            <div className="absolute z-30 left-0 top-full mt-1 w-48 p-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-lg">
              {(Object.keys(TEXT_COLORS) as TextColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyColor(c)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 cursor-pointer"
                >
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ background: TEXT_COLORS[c].light }} />
                  {TEXT_COLORS[c].label}
                </button>
              ))}
            </div>
          )}
        </div>
        {!compact && <Tool label="Highlight" onClick={() => wrap('==')}><Highlighter className={icon} /></Tool>}
        {!compact && <Tool label="Inline code" onClick={() => wrap('`')}><Code className={icon} /></Tool>}
        <Divider />
        <Tool label="Add link (Ctrl+K)" onClick={() => openLinkForm('link')} active={linkMode === 'link'}>
          <LinkIcon className={icon} />
        </Tool>
        {!compact && !singleLine && (
          <button
            type="button"
            title="Add a button, e.g. “Read the full story →”"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => openLinkForm('button')}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-semibold transition cursor-pointer ${
              linkMode === 'button'
                ? 'bg-red-600 text-white'
                : 'text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
            }`}
          >
            <MousePointerClick className="w-4 h-4" /> Button
          </button>
        )}
        <Tool label="Clear formatting" onClick={clearFormatting}><RemoveFormatting className={icon} /></Tool>
        {!singleLine && (
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="ml-auto inline-flex items-center gap-1 h-8 px-2 rounded-md text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{showPreview ? 'Hide preview' : 'Preview'}</span>
          </button>
        )}

        {/* Link / button form */}
        {linkMode && (
          <div className="absolute z-30 left-1 right-1 sm:right-auto sm:w-96 top-full mt-1 p-3 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-lg space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              {linkMode === 'button' ? 'Add a button' : 'Add a link'}
            </p>
            <input
              autoFocus
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder={linkMode === 'button' ? 'Button text, e.g. Read the full story' : 'Link text'}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            />
            <input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), submitLink())}
              placeholder="https://example.com/full-story"
              inputMode="url"
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            />
            {linkError && <p className="text-xs text-red-600">{linkError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLinkMode(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
              <button
                type="button"
                onClick={submitLink}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Insert
              </button>
            </div>
          </div>
        )}
      </div>

      {singleLine ? (
        <input
          ref={fieldRef}
          type="text"
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={fieldClass}
        />
      ) : (
        <textarea
          ref={fieldRef}
          aria-label={ariaLabel}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={fieldClass}
        />
      )}

      {showPreview && !singleLine && value.trim() && (
        <div className="px-3.5 py-3 border-t border-dashed border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-neutral-900/40 rounded-b-lg">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">How readers will see it</p>
          <div className="text-[15px] leading-relaxed text-slate-800 dark:text-neutral-300 whitespace-pre-line">
            <InlineText text={value} />
          </div>
        </div>
      )}
    </div>
  );
};
