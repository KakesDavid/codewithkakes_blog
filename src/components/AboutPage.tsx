import React from 'react';
import { ArrowRight, Mail, MapPin, Globe } from 'lucide-react';
import { Article } from '../types/blog';
import { AUTHOR_PROFILE } from '../config/author';
import { SocialIcons } from './common/SocialIcons';

interface AboutPageProps {
  articles: Article[];
  onNavigate: (path: string) => void;
  onOpenSubscribe: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ articles, onNavigate, onOpenSubscribe }) => {
  const latest = articles.slice(0, 3);
  const p = AUTHOR_PROFILE;

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      {/* Intro */}
      <header className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-8">
        <img
          src={p.avatar}
          alt={`Portrait of ${p.name}`}
          width={128}
          height={128}
          className="w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover ring-4 ring-white dark:ring-neutral-900 shadow-md shrink-0"
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-red-600 dark:text-red-400">About the author</p>
          <h1 className="mt-2 text-[30px] sm:text-[38px] font-bold tracking-tight leading-[1.1] text-slate-900 dark:text-white">
            {p.name}
          </h1>
          <p className="mt-2 text-[17px] text-slate-600 dark:text-neutral-400">{p.jobTitle} · Founder of CodeWithKakes</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500 dark:text-neutral-400">
            <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4" aria-hidden="true" />{p.location}</span>
            <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1.5 hover:text-red-600 dark:hover:text-red-400 transition-colors">
              <Mail className="w-4 h-4" aria-hidden="true" />{p.email}
            </a>
          </div>
        </div>
      </header>

      {/* Bio */}
      <section aria-label="Biography" className="mt-10 space-y-5 text-[16px] sm:text-[17px] leading-[1.75] text-slate-700 dark:text-neutral-300">
        {p.bio.map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </section>

      {/* Socials */}
      <section className="mt-10">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900 dark:text-white">Find me online</h2>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <SocialIcons size="md" withLabels />
          <a
            href={p.portfolio}
            target="_blank"
            rel="noopener noreferrer me"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-200 dark:border-neutral-800 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:border-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/60 dark:hover:bg-red-950/30 transition-colors"
          >
            <Globe className="w-4 h-4" aria-hidden="true" /> Portfolio
          </a>
        </div>
      </section>

      {/* Skills */}
      <section className="mt-10">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900 dark:text-white">What I work with</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {p.skills.map((s) => (
            <li key={s} className="px-3 py-1.5 rounded-md bg-slate-100 dark:bg-neutral-900 text-sm text-slate-700 dark:text-neutral-300">
              {s}
            </li>
          ))}
        </ul>
      </section>

      {/* Latest writing */}
      {latest.length > 0 && (
        <section className="mt-12">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">Latest writing</h2>
            <button onClick={() => onNavigate('/')} className="text-sm font-semibold text-red-600 dark:text-red-400 hover:underline underline-offset-4 cursor-pointer">
              All articles
            </button>
          </div>
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-neutral-900 border-y border-slate-200 dark:border-neutral-900">
            {latest.map((a) => (
              <li key={a.id}>
                <a
                  href={`/blog/${a.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/blog/${a.slug}`);
                  }}
                  className="group flex items-center justify-between gap-4 py-4"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-red-600 dark:text-red-400">{a.category?.name}</span>
                    <span className="block mt-1 text-[16px] font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                      {a.title}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-red-600 group-hover:translate-x-0.5 transition" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* CTA */}
      <section className="mt-12 rounded-2xl bg-slate-50 dark:bg-neutral-900/60 border border-slate-200 dark:border-neutral-800 p-6 sm:p-8">
        <h2 className="text-[20px] font-bold tracking-tight text-slate-900 dark:text-white">Work with me</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-neutral-400">
          Want to sponsor a post, advertise your product to developers, or hire me for a project? Send me an email.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href={`mailto:${p.email}?subject=${encodeURIComponent('Working with CodeWithKakes')}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
          >
            <Mail className="w-4 h-4" aria-hidden="true" /> Email me
          </a>
          <button
            onClick={onOpenSubscribe}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-300 dark:border-neutral-700 text-sm font-semibold text-slate-800 dark:text-neutral-200 hover:border-red-500 hover:text-red-600 transition-colors cursor-pointer"
          >
            Get the newsletter
          </button>
        </div>
      </section>
    </main>
  );
};
