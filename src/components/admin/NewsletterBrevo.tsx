import React, { useEffect, useMemo, useState } from 'react';
import { Send, FlaskConical, Loader2, CheckCircle2, AlertCircle, Users, RefreshCw } from 'lucide-react';
import { api, BrevoOverview } from '../../services/api';
import { Article } from '../../types/blog';

interface Props {
  token: string;
  adminEmail: string;
  articles: Article[];
}

const inputCls =
  'w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500';
const labelCls = 'block text-sm font-semibold text-slate-700 dark:text-neutral-300 mb-1.5';

export const NewsletterBrevo: React.FC<Props> = ({ token, adminEmail, articles }) => {
  const [overview, setOverview] = useState<BrevoOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [body, setBody] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [testEmail, setTestEmail] = useState(adminEmail);
  const [busy, setBusy] = useState<'test' | 'send' | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const published = useMemo(() => articles.filter((a) => a.status === 'published').slice(0, 12), [articles]);

  const load = async () => {
    setLoadingOverview(true);
    try {
      setOverview(await api.getBrevoOverview(token));
    } catch (err: any) {
      setOverview(null);
      setNotice({ type: 'error', text: err?.message || 'Could not reach Brevo.' });
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const send = async (mode: 'test' | 'send') => {
    setNotice(null);
    if (!subject.trim()) return setNotice({ type: 'error', text: 'Add a subject line first.' });
    if (!body.trim() && picked.length === 0) return setNotice({ type: 'error', text: 'Write a message or pick at least one article.' });
    setBusy(mode);
    try {
      const chosen = published
        .filter((a) => picked.includes(a.id))
        .map((a) => ({ slug: a.slug, title: a.title, excerpt: a.excerpt, image: a.featured_image }));
      const msg = await api.sendBrevoNewsletter(
        { subject: subject.trim(), previewText: previewText.trim(), body, articles: chosen, mode, testEmail, confirm: mode === 'send' ? 'SEND' : undefined },
        token
      );
      setNotice({ type: 'success', text: msg });
      if (mode === 'send') {
        setSubject('');
        setPreviewText('');
        setBody('');
        setPicked([]);
        load();
      }
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Sending failed.' });
    } finally {
      setBusy(null);
      setConfirmOpen(false);
    }
  };

  const listCount = overview?.list?.subscribers ?? 0;

  return (
    <section className="bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Send a newsletter</h3>
          <p className="text-sm text-slate-500 dark:text-neutral-400 mt-0.5">Sent through your Brevo account to everyone on your list.</p>
        </div>
        <div className="flex items-center gap-2">
          {loadingOverview ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Checking Brevo…</span>
          ) : overview?.canSend ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              <Users className="w-4 h-4" /> {listCount.toLocaleString()} on “{overview.list?.name || 'list'}”
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-sm font-semibold text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-4 h-4" /> Brevo not fully set up
            </span>
          )}
          <button type="button" onClick={load} aria-label="Refresh Brevo status" className="inline-flex w-9 h-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!loadingOverview && overview && !overview.canSend && (
        <div className="mb-5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm leading-relaxed text-amber-800 dark:text-amber-200">
          Add these to your server settings to send newsletters: {!overview.connected && <code className="font-mono">BREVO_API_KEY</code>}{' '}
          {!overview.senderEmail && <code className="font-mono">BREVO_SENDER_EMAIL</code>}{' '}
          {!overview.listId && <code className="font-mono">BREVO_LIST_ID</code>}
          {overview.error && <span className="block mt-1">{overview.error}</span>}
        </div>
      )}

      {notice && (
        <div role="status" className={`mb-4 flex items-start gap-2 rounded-lg p-3 text-sm ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'}`}>
          {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div>
            <label htmlFor="nl-subject" className={labelCls}>Subject line</label>
            <input id="nl-subject" className={inputCls} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} placeholder="This week: 3 React patterns worth stealing" />
          </div>
          <div>
            <label htmlFor="nl-preview" className={labelCls}>Preview text <span className="font-normal text-slate-400">(shown next to the subject in the inbox)</span></label>
            <input id="nl-preview" className={inputCls} value={previewText} maxLength={200} onChange={(e) => setPreviewText(e.target.value)} placeholder="Plus a free checklist for your next project" />
          </div>
          <div>
            <label htmlFor="nl-body" className={labelCls}>Message</label>
            <textarea id="nl-body" rows={10} className={`${inputCls} leading-relaxed`} value={body} onChange={(e) => setBody(e.target.value)} placeholder={'Hi friend,\n\nHere is what I published this week…\n\n## Section title\n- bullet point\n- **bold** and *italic* work too'} />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-neutral-500">Leave a blank line between paragraphs. Use ## for a heading and - for bullet points. Links are clickable automatically.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <span className={labelCls}>Add articles <span className="font-normal text-slate-400">(optional)</span></span>
            <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-neutral-800 divide-y divide-slate-100 dark:divide-neutral-900">
              {published.length === 0 ? (
                <p className="p-3 text-sm text-slate-500">No published articles yet.</p>
              ) : (
                published.map((a) => (
                  <label key={a.id} className="flex items-start gap-2.5 p-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-neutral-900">
                    <input
                      type="checkbox"
                      className="mt-0.5 w-4 h-4 accent-red-600"
                      checked={picked.includes(a.id)}
                      onChange={(e) => setPicked((p) => (e.target.checked ? [...p, a.id].slice(0, 6) : p.filter((id) => id !== a.id)))}
                    />
                    <span className="text-sm leading-snug text-slate-800 dark:text-neutral-200">{a.title}</span>
                  </label>
                ))
              )}
            </div>
          </div>
          <div>
            <label htmlFor="nl-test" className={labelCls}>Send a test to</label>
            <input id="nl-test" type="email" className={inputCls} value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" disabled={!!busy} onClick={() => send('test')} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-neutral-700 px-4 text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-neutral-900 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
              {busy === 'test' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />} Send test email
            </button>
            <button type="button" disabled={!!busy || !overview?.canSend} onClick={() => setConfirmOpen(true)} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2">
              <Send className="w-4 h-4" /> Send to {listCount.toLocaleString()} subscribers
            </button>
          </div>
        </div>
      </div>

      {overview?.campaigns && overview.campaigns.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Recent newsletters</h4>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-neutral-800">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50 dark:bg-neutral-900 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Subject</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold text-right">Opens</th>
                  <th className="px-3 py-2 font-semibold text-right">Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-900">
                {overview.campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2.5 text-slate-900 dark:text-white">{c.subject || c.name}</td>
                    <td className="px-3 py-2.5 capitalize text-slate-500">{c.status}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-neutral-300">{c.stats?.opens ?? '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-neutral-300">{c.stats?.clicks ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="nl-confirm-title">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-neutral-950 p-5 shadow-2xl">
            <h4 id="nl-confirm-title" className="text-lg font-bold text-slate-900 dark:text-white">Send to {listCount.toLocaleString()} subscribers?</h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-neutral-400">“{subject || 'Untitled'}” goes out right away and can't be unsent. Send yourself a test first if you haven't.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className="min-h-[40px] rounded-lg px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800">Cancel</button>
              <button type="button" disabled={busy === 'send'} onClick={() => send('send')} className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                {busy === 'send' && <Loader2 className="w-4 h-4 animate-spin" />} Send now
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
