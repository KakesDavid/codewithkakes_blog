import React, { useState } from 'react';
import { Send, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

export const NewsletterCard: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@') || !email.includes('.')) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api.subscribeNewsletter(email);
      setIsSubscribed(true);
    } catch (err: any) {
      setError(err.message || 'Subscription failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-black rounded-xl border border-slate-200/90 dark:border-neutral-900 p-6 shadow-xs">
      {/* Icon */}
      <div className="w-10 h-10 rounded-lg flex items-center justify-center text-blue-600 dark:text-red-500 mb-3">
        <Send className="w-5 h-5 -rotate-12 stroke-[2.2]" />
      </div>

      {/* Header */}
      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
        Stay Ahead of Tech.
      </h3>

      {/* Subtitle */}
      <p className="mt-2 text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
        Get the latest AI tools, developer resources, cloud updates and cybersecurity insights
        delivered to your inbox.
      </p>

      {/* Form / Success */}
      {isSubscribed ? (
        <div className="mt-5 p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center animate-fade-in">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-1.5" />
          <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
            You're on the list!
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
            Check your inbox for the latest developer dispatch.
          </p>
          <button
            onClick={() => {
              setIsSubscribed(false);
              setEmail('');
            }}
            className="mt-3 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 underline cursor-pointer"
          >
            Add another email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your email address"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-[#FBFBFC] dark:bg-neutral-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-red-500/20 focus:border-blue-500 dark:focus:border-red-600 transition-all"
            />
            {error && <p className="text-[11px] text-rose-500 mt-1">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#0F172A] dark:bg-red-600 hover:bg-slate-800 dark:hover:bg-red-700 active:scale-[0.99] text-white font-semibold text-xs rounded-lg transition-colors shadow-xs cursor-pointer disabled:opacity-70"
          >
            {loading ? 'Subscribing...' : 'Subscribe'}
          </button>

          <span className="text-[11px] text-slate-400 dark:text-neutral-500 text-center block pt-1">
            No spam. Just useful technology.
          </span>
        </form>
      )}
    </div>
  );
};
