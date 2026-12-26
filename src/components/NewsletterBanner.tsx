import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../services/api';

const ROLES = ['Founder', 'Investor', 'Talent', 'Tech Enthusiast'] as const;

export const NewsletterBanner: React.FC = () => {
  const [selectedRole, setSelectedRole] = useState<string>('Founder');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !email.includes('@') || !email.includes('.')) {
      setError('Please provide a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.subscribeNewsletter(email.trim(), name.trim() || undefined, selectedRole);
      if (res.success) {
        setIsSubscribed(true);
      } else {
        setError(res.error || res.message || 'Subscription failed. Please try again.');
      }
    } catch (err: any) {
      setError(err?.message || 'Subscription failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label="Newsletter Subscription" className="w-full relative overflow-hidden bg-[#e02424] text-white">
      {/* Subtle decorative background noise/glow */}
      <div className="absolute inset-0 bg-radial from-red-500/20 via-transparent to-black/20 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Column: Form & Content */}
          <div className="lg:col-span-7 xl:col-span-7 space-y-6">
            <div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white font-sans">
                Become an Insider
              </h2>
              <p className="mt-3 text-base sm:text-lg text-red-50/90 font-medium max-w-xl leading-relaxed">
                Get a weekly newsletter roundup on African Tech, engineering architectures, and deep dev insights.
              </p>
            </div>

            {isSubscribed ? (
              <div className="p-6 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/20 text-white animate-fade-in space-y-3 max-w-lg">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-white shrink-0" />
                  <h3 className="text-xl font-bold">You're on the Insider list!</h3>
                </div>
                <p className="text-sm text-red-50/90 leading-relaxed">
                  Thank you for joining as a <span className="font-bold underline decoration-white/40">{selectedRole}</span>. Keep an eye on your inbox for our next weekly engineering dispatch.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsSubscribed(false);
                    setName('');
                    setEmail('');
                  }}
                  className="text-xs font-semibold underline text-white hover:text-red-100 transition-colors pt-1 cursor-pointer"
                >
                  Subscribe another email
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Role selection radio / check buttons */}
                <div>
                  <label className="block text-sm sm:text-base font-bold text-white mb-3">
                    I am a/an:
                  </label>
                  <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                    {ROLES.map((role) => {
                      const isChecked = selectedRole === role;
                      return (
                        <label
                          key={role}
                          className="flex items-center gap-2 cursor-pointer select-none group"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => setSelectedRole(role)}
                            className="sr-only"
                          />
                          <span
                            className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all ${
                              isChecked
                                ? 'bg-white border-white text-red-600'
                                : 'border-white/60 bg-transparent group-hover:border-white'
                            }`}
                          >
                            {isChecked && (
                              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
                                <path d="M0 11l2-2 5 5L18 3l2 2L7 18z" />
                              </svg>
                            )}
                          </span>
                          <span className={`text-sm sm:text-base font-medium transition-colors ${isChecked ? 'text-white font-bold' : 'text-red-50/90 group-hover:text-white'}`}>
                            {role}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Input Fields: Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                  <div>
                    <label htmlFor="newsletter-name" className="block text-xs sm:text-sm font-bold text-white mb-1.5">
                      Name
                    </label>
                    <input
                      id="newsletter-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full px-4 py-3 rounded-lg bg-red-800/40 border border-white/30 text-white placeholder-red-200/60 focus:outline-hidden focus:ring-2 focus:ring-white focus:bg-red-800/60 transition-all text-sm sm:text-base"
                    />
                  </div>

                  <div>
                    <label htmlFor="newsletter-email" className="block text-xs sm:text-sm font-bold text-white mb-1.5">
                      Email <span className="text-white/80">*</span>
                    </label>
                    <input
                      id="newsletter-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. john@example.com"
                      className="w-full px-4 py-3 rounded-lg bg-red-800/40 border border-white/30 text-white placeholder-red-200/60 focus:outline-hidden focus:ring-2 focus:ring-white focus:bg-red-800/60 transition-all text-sm sm:text-base"
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-xs sm:text-sm text-white bg-black/30 px-3 py-2 rounded-md max-w-xl font-medium">
                    {error}
                  </p>
                )}

                {/* Submit button: matching blue accent from design screenshot */}
                <div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center px-8 py-3 rounded-lg font-bold text-white bg-[#4f46e5] hover:bg-[#4338ca] active:scale-[0.99] transition-all shadow-md hover:shadow-lg disabled:opacity-60 cursor-pointer text-sm sm:text-base"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                        Subscribing...
                      </>
                    ) : (
                      'Subscribe'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: Character Illustration (Hidden on mobile/tablet, visible on desktop lg+) */}
          <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 justify-end items-end relative min-h-[300px]">
            <div className="relative w-full max-w-[420px] flex items-end justify-end">
              <img
                src="/newsletter.png"
                alt="Tech Developer Newsletter Character"
                className="w-full h-auto max-h-[380px] object-contain object-bottom drop-shadow-md select-none transition-opacity duration-300"
              />
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
