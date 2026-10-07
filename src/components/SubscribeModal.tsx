import React, { useState } from 'react';
import { X, Send, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

interface SubscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubscribeModal: React.FC<SubscribeModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please provide a valid email address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api.subscribeNewsletter(email, name);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Subscription failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-black rounded-2xl shadow-2xl border border-slate-200 dark:border-neutral-900 p-6 sm:p-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Welcome to CodeWithKakes!
            </h3>
            <p className="text-xs text-slate-600 dark:text-neutral-400 mt-2 leading-relaxed">
              We've registered <span className="font-semibold text-slate-800 dark:text-neutral-200">{email}</span>. You'll receive our weekly technical teardowns directly in your inbox.
            </p>
            <button
              onClick={() => {
                setSubmitted(false);
                setEmail('');
                setName('');
                onClose();
              }}
              className="mt-6 w-full py-2.5 bg-blue-600 dark:bg-red-600 hover:bg-blue-700 dark:hover:bg-red-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Back to Blog
            </button>
          </div>
        ) : (
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-red-950/50 text-blue-600 dark:text-red-500 flex items-center justify-center mb-3">
              <Send className="w-5 h-5 -rotate-12" />
            </div>

            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Join 42,000+ Engineers
            </h3>

            <p className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
              Actionable tutorials, architecture breakdowns, security advisories, and the latest in AI and cloud systems.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Your First Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Alex"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-red-500/20 focus:border-blue-500 dark:focus:border-red-600"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-red-500/20 focus:border-blue-500 dark:focus:border-red-600"
                />
                {error && <p className="text-[11px] text-rose-500 mt-1">{error}</p>}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400 pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Zero spam. Unsubscribe anytime in 1-click.</span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white font-semibold text-xs sm:text-sm rounded-lg transition-colors shadow-sm cursor-pointer disabled:opacity-70"
              >
                {loading ? 'Subscribing...' : 'Get Free Weekly Dispatch'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
