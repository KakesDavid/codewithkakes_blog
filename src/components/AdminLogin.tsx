import React, { useEffect, useRef, useState } from 'react';
import { Lock, ArrowLeft, AlertCircle, Mail, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

interface AdminLoginProps {
  onSuccess: (token: string, user: any, expiresAt?: string) => void;
  onNavigate: (path: string) => void;
}

type Step = 'google' | 'code';

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onNavigate }) => {
  const [step, setStep] = useState<Step>('google');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  const sendCode = async () => {
    const res = await api.requestAdminOtp();
    setTicket(res.ticket);
    setSentTo(res.sentTo);
    setCode('');
    setResendIn(45);
    setStep('code');
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError('');
    try {
      await api.startGoogleSignIn();
      await sendCode();
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (/popup-closed|cancelled-popup/i.test(msg)) setError('Sign-in was cancelled.');
      else setError(msg || 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendIn > 0) return;
    setLoading(true);
    setError('');
    try {
      await sendCode();
    } catch (err: any) {
      setError(err?.message || 'Could not send a new code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.verifyAdminOtp(ticket, code);
      localStorage.setItem('cwk_admin_token', res.token);
      localStorage.setItem('cwk_admin_user', JSON.stringify(res.user));
      localStorage.setItem('cwk_admin_expires', res.expiresAt);
      onSuccess(res.token, res.user, res.expiresAt);
    } catch (err: any) {
      setError(err?.message || 'That code could not be verified.');
      setCode('');
      codeRef.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  const cancel = async () => {
    await api.logout().catch(() => undefined);
    setStep('google');
    setTicket('');
    setCode('');
    setError('');
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center py-10 px-4">
      <div className="w-full max-w-md bg-white dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-2xl p-6 sm:p-8 shadow-xl shadow-slate-200/50 dark:shadow-none">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white mb-6 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to blog
        </button>

        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-red-50 dark:bg-red-950/50 rounded-xl flex items-center justify-center text-red-600 dark:text-red-500 mx-auto mb-4">
            {step === 'google' ? <Lock className="w-6 h-6" /> : <Mail className="w-6 h-6" />}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {step === 'google' ? 'Admin sign-in' : 'Check your email'}
          </h1>
          <p className="text-sm leading-relaxed text-slate-500 dark:text-neutral-400 mt-2">
            {step === 'google'
              ? 'Sign in with the CodeWithKakes Google account. A one-time code will be emailed to you next.'
              : <>We sent a 6-digit code to <span className="font-semibold text-slate-800 dark:text-neutral-200">{sentTo}</span>. It expires in 10 minutes.</>}
          </p>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'google' ? (
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 text-[15px] font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-neutral-950"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <GoogleIcon />}
            {loading ? 'Signing in…' : 'Continue with Google'}
          </button>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <label htmlFor="otp" className="block text-sm font-semibold text-slate-700 dark:text-neutral-300">
              Sign-in code
            </label>
            <input
              id="otp"
              ref={codeRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="w-full min-h-[56px] rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-center text-2xl font-bold tracking-[0.5em] text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-neutral-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
            />
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-[15px] font-semibold text-white hover:bg-red-700 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-neutral-950"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
              {loading ? 'Checking…' : 'Verify and open dashboard'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={cancel} className="font-medium text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
                Use another account
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={resendIn > 0 || loading}
                className="font-semibold text-red-600 hover:text-red-700 disabled:text-slate-400 dark:disabled:text-neutral-600 disabled:cursor-not-allowed rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-xs leading-relaxed text-center text-slate-400 dark:text-neutral-500">
          Only codewithkakes@gmail.com can open this dashboard. Sessions end after 12 hours.
        </p>
      </div>
    </div>
  );
};
