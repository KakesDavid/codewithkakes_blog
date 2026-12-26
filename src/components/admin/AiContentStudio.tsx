import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Search,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  ArrowRight,
  FileText,
  Clock,
  Layers,
  Link as LinkIcon,
  Image as ImageIcon,
  Check,
  History,
  Trash2,
  ChevronRight,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Category, Article } from '../../types/blog';
import {
  AiContentType,
  AiTargetLength,
  AiResearchDepth,
  ResearchReport,
  GeneratedArticleResult,
} from '../../types/aiContent';
import { api } from '../../services/api';

interface AiContentStudioProps {
  categories: Category[];
  token: string;
  onOpenDraft: (article: Article) => void;
  onRefreshArticles: () => void;
}

const CONTENT_TYPES: AiContentType[] = [
  'Normal Article',
  'Daily News / General',
  'Technology Explainer',
  'Tutorial',
  'How-To Guide',
  'News / Current Development',
  'Product/Tool Analysis',
  'Comparison',
  'Opinion/Analysis',
  'Industry Report',
  'Beginner Guide',
  'Developer Resource',
];

const TARGET_LENGTHS: AiTargetLength[] = [
  '1,500–2,500 words',
  '1,200–1,800 words',
  '400–700 words',
  '300–500 words',
  '600–900 words',
  '800–1,200 words',
  'Custom',
];

export const AiContentStudio: React.FC<AiContentStudioProps> = ({
  categories,
  token,
  onOpenDraft,
  onRefreshArticles,
}) => {
  // Navigation / Workflow step: 'topic' | 'research' | 'generated'
  const [step, setStep] = useState<'topic' | 'research' | 'generated'>('topic');

  // Step 1: Form state
  const [topic, setTopic] = useState('');
  const [contentType, setContentType] = useState<AiContentType>('Technology Explainer');
  const [targetLength, setTargetLength] = useState<AiTargetLength>('1,500–2,500 words');
  const [researchDepth, setResearchDepth] = useState<AiResearchDepth>('Standard');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [additionalInstructions, setAdditionalInstructions] = useState('');

  // Step 2 & 3: Research and generation results
  const [activeResearch, setActiveResearch] = useState<ResearchReport | null>(null);
  const [activeGeneration, setActiveGeneration] = useState<{
    article: Article;
    generated: GeneratedArticleResult;
  } | null>(null);

  // Loading and error states
  const [researching, setResearching] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Past research sessions
  const [sessions, setSessions] = useState<ResearchReport[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Ensure categoryId is valid on category load
  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  // Load past research sessions on mount
  useEffect(() => {
    loadSessions();
  }, [token]);

  const loadSessions = async () => {
    try {
      const data = await api.aiGetResearchSessions(token);
      setSessions(data);
    } catch {
      // Non-blocking
    }
  };

  // Step 1: Start Research
  const handleStartResearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    if (!topic.trim()) {
      setError('Please enter an article topic or concept to research.');
      return;
    }

    setResearching(true);
    try {
      const report = await api.aiResearchTopic(
        {
          topic: topic.trim(),
          contentType,
          targetLength,
          researchDepth,
          categoryId: categoryId || categories[0]?.id,
          additionalInstructions: additionalInstructions.trim() || undefined,
        },
        token
      );

      setActiveResearch(report);
      setStep('research');
      loadSessions();
    } catch (err: any) {
      setError(err.message || 'Research could not be completed. Please check your topic or try again.');
    } finally {
      setResearching(false);
    }
  };

  // Step 1 Direct: Instant Generate Article Draft (1-Click)
  const handleDirectGenerate = async () => {
    setError(null);
    if (!topic.trim()) {
      setError('Please enter an article topic or concept to generate.');
      return;
    }

    setGenerating(true);
    try {
      const res = await api.aiGenerateArticle(
        {
          topic: topic.trim(),
          contentType,
          targetLength,
          researchDepth,
          categoryId: categoryId || categories[0]?.id,
          additionalInstructions: additionalInstructions.trim() || undefined,
        },
        token
      );

      setActiveGeneration(res);
      setStep('generated');
      onRefreshArticles();
      loadSessions();
    } catch (err: any) {
      setError(err.message || 'Article generation failed. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  // Step 2: Generate Article Draft from Research
  const handleGenerateArticle = async () => {
    if (!activeResearch) return;
    setError(null);
    setGenerating(true);

    try {
      const res = await api.aiGenerateArticle(
        {
          researchId: activeResearch.id,
          research: activeResearch,
        },
        token
      );

      setActiveGeneration(res);
      setStep('generated');
      onRefreshArticles();
      loadSessions();
    } catch (err: any) {
      setError(err.message || 'Article generation failed. You can retry with this research report.');
    } finally {
      setGenerating(false);
    }
  };

  // Delete a session
  const handleDeleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.aiDeleteResearchSession(id, token);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeResearch?.id === id) {
        setActiveResearch(null);
        setStep('topic');
      }
    } catch {
      // Ignore
    }
  };

  // Resume or view a past session
  const handleSelectSession = (s: ResearchReport) => {
    setActiveResearch(s);
    setTopic(s.topic);
    setContentType(s.content_type);
    setTargetLength(s.target_length);
    setResearchDepth(s.research_depth);
    setCategoryId(s.category_id);
    setStep('research');
    setShowHistory(false);
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-900 dark:text-white">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-red-950/60 text-blue-600 dark:text-red-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">AI Content Studio</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-red-950/60 text-blue-700 dark:text-red-400">
                Grounding + Synthesis
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Research-first drafting engine. Gathers sources, synthesizes outline, and generates human-reviewable drafts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-semibold text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-800 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-500" />
              <span>Past Research ({sessions.length})</span>
            </button>
          )}

          {step !== 'topic' && (
            <button
              type="button"
              onClick={() => {
                setStep('topic');
                setActiveGeneration(null);
                setError(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              + New Topic
            </button>
          )}
        </div>
      </div>

      {/* History Drawer */}
      {showHistory && sessions.length > 0 && (
        <div className="bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-900 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-neutral-300">
            <span>Saved Research Reports</span>
            <button
              onClick={() => setShowHistory(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200 cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => handleSelectSession(s)}
                className="group p-3 rounded-lg bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 hover:border-blue-400 dark:hover:border-red-600 transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-red-500">
                      {s.content_type}
                    </span>
                    <button
                      onClick={(e) => handleDeleteSession(s.id, e)}
                      className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                      title="Delete session"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <h4 className="text-xs font-bold line-clamp-2 leading-snug group-hover:text-blue-600 dark:group-hover:text-red-400 transition-colors">
                    {s.topic}
                  </h4>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-neutral-900 flex items-center justify-between text-[10px] text-slate-400 dark:text-neutral-500">
                  <span>{new Date(s.researched_at).toLocaleDateString()}</span>
                  <span className="flex items-center gap-1 font-semibold text-blue-600 dark:text-red-400">
                    Open <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5 animate-shake">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div className="flex-1 min-w-0">
            <span className="font-bold block">Action failed:</span>
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Stepper Progress Indicator */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 text-xs font-semibold">
        <div
          className={`p-3 rounded-xl border flex items-center gap-2.5 transition-colors ${
            step === 'topic'
              ? 'bg-blue-50/70 dark:bg-red-950/40 border-blue-200 dark:border-red-900 text-blue-700 dark:text-red-400'
              : 'bg-white dark:bg-black border-slate-200 dark:border-neutral-900 text-slate-500 dark:text-neutral-400'
          }`}
        >
          <div className="w-5 h-5 rounded-full bg-blue-600 dark:bg-red-600 text-white flex items-center justify-center text-[10px] font-bold">
            1
          </div>
          <span className="truncate">1. Topic & Config</span>
        </div>

        <div
          className={`p-3 rounded-xl border flex items-center gap-2.5 transition-colors ${
            step === 'research'
              ? 'bg-blue-50/70 dark:bg-red-950/40 border-blue-200 dark:border-red-900 text-blue-700 dark:text-red-400'
              : 'bg-white dark:bg-black border-slate-200 dark:border-neutral-900 text-slate-500 dark:text-neutral-400'
          }`}
        >
          <div className="w-5 h-5 rounded-full bg-blue-600 dark:bg-red-600 text-white flex items-center justify-center text-[10px] font-bold">
            2
          </div>
          <span className="truncate">2. Research Report</span>
        </div>

        <div
          className={`p-3 rounded-xl border flex items-center gap-2.5 transition-colors ${
            step === 'generated'
              ? 'bg-blue-50/70 dark:bg-red-950/40 border-blue-200 dark:border-red-900 text-blue-700 dark:text-red-400'
              : 'bg-white dark:bg-black border-slate-200 dark:border-neutral-900 text-slate-500 dark:text-neutral-400'
          }`}
        >
          <div className="w-5 h-5 rounded-full bg-blue-600 dark:bg-red-600 text-white flex items-center justify-center text-[10px] font-bold">
            3
          </div>
          <span className="truncate">3. Generated Draft</span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* STEP 1: TOPIC & CONFIGURATION FORM                        */}
      {/* ======================================================== */}
      {step === 'topic' && (
        <form
          onSubmit={handleStartResearch}
          className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-6 sm:p-7 shadow-xs space-y-6"
        >
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-300 mb-2">
              Topic or Article Idea *
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. How AI coding agents are changing software development"
              disabled={researching}
              required
              className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-red-500/20 focus:border-blue-500 dark:focus:border-red-600 transition-all font-medium"
            />
            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1.5">
              Enter a specific technical topic, architectural teardown, benchmark comparison, or tutorial concept.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Content Type */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-neutral-300 mb-1.5">
                Content Type
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as AiContentType)}
                disabled={researching}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-red-600"
              >
                {CONTENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Length */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-neutral-300 mb-1.5">
                Target Length
              </label>
              <select
                value={targetLength}
                onChange={(e) => setTargetLength(e.target.value as AiTargetLength)}
                disabled={researching}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-red-600"
              >
                {TARGET_LENGTHS.map((len) => (
                  <option key={len} value={len}>
                    {len}
                  </option>
                ))}
              </select>
            </div>

            {/* Research Depth */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-neutral-300 mb-1.5">
                Research Depth
              </label>
              <select
                value={researchDepth}
                onChange={(e) => setResearchDepth(e.target.value as AiResearchDepth)}
                disabled={researching}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-red-600"
              >
                <option value="Standard">Standard (Broad synthesis)</option>
                <option value="Deep">Deep (Multi-source technical audit)</option>
              </select>
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-neutral-300 mb-1.5">
                Publication Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={researching}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-red-600"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Additional Guidance */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-neutral-300 mb-1.5">
              Additional Editorial Instructions (Optional)
            </label>
            <textarea
              rows={3}
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="e.g. Write for senior TypeScript developers. Include concrete code comparisons and evaluate latency tradeoffs."
              disabled={researching}
              className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-red-600"
            />
          </div>

          {/* Action Button & Disclaimer */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 dark:border-neutral-900">
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Step 1 only executes research. No draft is published automatically.</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={researching || generating || !topic.trim()}
                className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white hover:bg-slate-50 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-slate-800 dark:text-neutral-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {researching ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-600 dark:text-red-500" />
                    <span>Researching Topic...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 text-blue-600 dark:text-red-500" />
                    <span>RESEARCH FIRST</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDirectGenerate}
                disabled={researching || generating || !topic.trim()}
                className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Generating Complete Draft...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>GENERATE ARTICLE DRAFT</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ======================================================== */}
      {/* STEP 2: RESEARCH REPORT PREVIEW                           */}
      {/* ======================================================== */}
      {step === 'research' && activeResearch && (
        <div className="space-y-6 animate-fade-in">
          {/* Status & Action Bar */}
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h3 className="text-sm font-bold">Research Stage Complete</h3>
                <span className="text-[10px] text-slate-400 dark:text-neutral-500">
                  Researched on {new Date(activeResearch.researched_at).toLocaleString()}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold mt-1">"{activeResearch.topic}"</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartResearch}
                disabled={researching || generating}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-semibold text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-800 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${researching ? 'animate-spin' : ''}`} />
                <span>Refresh Research</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateArticle}
                disabled={generating}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Synthesizing Article Draft...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>GENERATE ARTICLE FROM RESEARCH</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Research Summary Card */}
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-neutral-900 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-300">
              <FileText className="w-4 h-4 text-blue-600 dark:text-red-500" />
              <span>Executive Research Summary</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
              {activeResearch.research_summary}
            </p>
          </div>

          {/* Key Findings & Facts to Verify Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Key Findings */}
            <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-neutral-900 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Key Technical Findings ({activeResearch.key_findings.length})</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-neutral-300">
                {activeResearch.key_findings.map((finding, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-red-500 mt-1.5 shrink-0" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Facts Requiring Verification */}
            <div className="bg-white dark:bg-black border border-amber-200 dark:border-amber-900/60 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-amber-100 dark:border-amber-950 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-500" />
                <span>Editorial Check / Facts to Verify ({activeResearch.facts_to_verify.length})</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-neutral-300">
                {activeResearch.facts_to_verify.map((fact, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommended Angle & Outline */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">
                Recommended Angle
              </span>
              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-neutral-200 leading-relaxed">
                {activeResearch.recommended_angle}
              </p>
              <div className="pt-2 text-[11px] text-slate-500 dark:text-neutral-400">
                <span className="font-semibold block">Target Audience:</span>
                <span>{activeResearch.recommended_audience}</span>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 block">
                Proposed Article Structure
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {activeResearch.recommended_outline.map((sec, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900 font-medium text-slate-700 dark:text-neutral-300"
                  >
                    {sec}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Research Sources Section */}
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-neutral-900">
              <div className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-blue-600 dark:text-red-500" />
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Verified Research Sources ({activeResearch.sources.length})
                </h4>
              </div>
              <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                Grounding citations and primary references
              </span>
            </div>

            {activeResearch.sources.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-neutral-400 italic">
                No external URLs were captured for this topic.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeResearch.sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200/80 dark:border-neutral-900 flex flex-col justify-between space-y-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-red-950/60 text-blue-700 dark:text-red-400">
                          {src.domain || 'Source'}
                        </span>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-blue-600 dark:hover:text-red-400 p-0.5 transition-colors"
                            title="Open external source"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <h5 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                        {src.title}
                      </h5>
                      {src.snippet && (
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-2 mt-1 italic">
                          "{src.snippet}"
                        </p>
                      )}
                    </div>
                    {src.why_used && (
                      <span className="text-[10px] text-slate-400 dark:text-neutral-500 pt-1 block border-t border-slate-200/40 dark:border-neutral-900">
                        {src.why_used}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STEP 3: GENERATED ARTICLE SUMMARY & DRAFT HAND-OFF        */}
      {/* ======================================================== */}
      {step === 'generated' && activeGeneration && (
        <div className="space-y-6 animate-fade-in">
          {/* Success Banner Card */}
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Check className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
                    Article Draft Created & Saved!
                  </h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                    STATUS: DRAFT
                  </span>
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                  The article is safely saved as an unpublished draft. Review content, add custom images, and manually publish when ready.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenDraft({
                  ...activeGeneration.article,
                  read_time: activeGeneration.generated.read_time || activeGeneration.article.read_time,
                })
              }
              className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm shrink-0"
            >
              <span>OPEN DRAFT IN EDITOR</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Draft Overview Cards */}
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-6 shadow-xs space-y-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-red-500">
                {activeGeneration.generated.category_name}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                {activeGeneration.generated.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 mt-2 leading-relaxed">
                {activeGeneration.generated.excerpt}
              </p>
            </div>

            {/* Quick Metadata Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-neutral-900 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900">
                <span className="text-[10px] text-slate-400 dark:text-neutral-500 uppercase font-bold block">
                  Slug
                </span>
                <span className="font-mono text-xs text-slate-800 dark:text-neutral-200 truncate block mt-0.5">
                  /blog/{activeGeneration.generated.slug}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900">
                <span className="text-[10px] text-slate-400 dark:text-neutral-500 uppercase font-bold block">
                  Length
                </span>
                <span className="font-semibold text-slate-800 dark:text-neutral-200 block mt-0.5">
                  {activeGeneration.generated.word_count.toLocaleString()} words ({activeGeneration.generated.read_time})
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900">
                <span className="text-[10px] text-slate-400 dark:text-neutral-500 uppercase font-bold block">
                  SEO Title
                </span>
                <span className="font-medium text-slate-800 dark:text-neutral-200 truncate block mt-0.5">
                  {activeGeneration.generated.seo_title}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900">
                <span className="text-[10px] text-slate-400 dark:text-neutral-500 uppercase font-bold block">
                  Tags ({activeGeneration.generated.tags.length})
                </span>
                <span className="font-medium text-slate-800 dark:text-neutral-200 truncate block mt-0.5">
                  {activeGeneration.generated.tags.join(', ')}
                </span>
              </div>
            </div>

            {/* Media & Internal Links Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4 border-t border-slate-100 dark:border-neutral-900">
              {/* Media Suggestions */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-300">
                  <ImageIcon className="w-4 h-4 text-blue-600 dark:text-red-500" />
                  <span>Media Placement Suggestions</span>
                </div>
                {activeGeneration.generated.media_suggestions.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No media suggestions generated.</p>
                ) : (
                  <div className="space-y-2">
                    {activeGeneration.generated.media_suggestions.map((m, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900 text-xs space-y-1"
                      >
                        <span className="font-bold text-blue-600 dark:text-red-400 text-[11px] block">
                          {m.placement}
                        </span>
                        <p className="text-slate-700 dark:text-neutral-300 font-medium">{m.description}</p>
                        <p className="text-[11px] text-slate-400">Alt text: "{m.alt_text}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Internal Link Suggestions */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-300">
                  <LinkIcon className="w-4 h-4 text-blue-600 dark:text-red-500" />
                  <span>Internal Link Opportunities</span>
                </div>
                {activeGeneration.generated.internal_link_suggestions.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    No matching internal catalog links identified.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeGeneration.generated.internal_link_suggestions.map((l, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-100 dark:border-neutral-900 text-xs space-y-1"
                      >
                        <span className="font-bold text-slate-800 dark:text-neutral-200">
                          Anchor: "{l.anchor}"
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-neutral-400">
                          <span>Links to:</span>
                          <span className="font-semibold text-blue-600 dark:text-red-400">{l.article_title}</span>
                          <span className="font-mono">({l.url})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Editorial Check / Verification Notes */}
            {activeGeneration.generated.verification_notes.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-500" />
                  <span>Editorial Verification Checklist</span>
                </div>
                <ul className="space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                  {activeGeneration.generated.verification_notes.map((note, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Final Action Bar */}
            <div className="pt-4 border-t border-slate-100 dark:border-neutral-900 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep('topic');
                  setActiveResearch(null);
                  setActiveGeneration(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-neutral-800 text-xs font-semibold text-slate-600 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
              >
                Start Another Article
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenDraft({
                    ...activeGeneration.article,
                    read_time: activeGeneration.generated.read_time || activeGeneration.article.read_time,
                  })
                }
                className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
              >
                <span>OPEN DRAFT IN EDITOR</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
