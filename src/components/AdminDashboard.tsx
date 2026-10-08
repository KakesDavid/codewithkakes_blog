import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  FileText,
  FolderTree,
  Tag as TagIcon,
  Image as ImageIcon,
  Mail,
  Settings,
  Plus,
  Edit,
  Trash2,
  ExternalLink,
  Eye,
  CheckCircle2,
  Clock,
  Star,
  Save,
  Send,
  LogOut,
  AlertCircle,
  Heading1,
  Heading2,
  Bold,
  Italic,
  Code,
  List,
  Quote,
  Link as LinkIcon,
  Upload,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { Article, Category, Tag, NewsletterSubscriber, DashboardStats, User, ContentBlock } from '../types/blog';
import { api } from '../services/api';
import { AnalyticsSummary } from '../services/analytics';
import { resetCookieConsent, CURRENT_CONSENT_VERSION } from '../utils/cookieConsent';
import { AiContentStudio } from './admin/AiContentStudio';
import { DashboardStatsSkeleton, TableSkeleton } from './common/Skeletons';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { BlockEditor } from './blocks/BlockEditor';
import {
  parseContentToBlocks,
  serializeBlocksToContent,
  generateBlockId,
} from '../utils/contentBlocks';
import { getSavedCloudinaryConfig, CloudinaryConfig, getCloudinaryStatus, CloudinaryStatus, uploadToCloudinary } from '../services/cloudinary';

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
  onLogout: () => void;
  currentUser: User;
  categories: Category[];
  onRefreshData: () => void;
  token: string;
}

const SAMPLE_MEDIA = [
  { name: 'AI Code & Laptop', url: '/src/assets/images/hero_openai_laptop_1791327071378.jpg' },
  { name: 'Developer Desk', url: '/src/assets/images/article_developer_tools_1791327083134.jpg' },
  { name: 'Cloud Datacenter', url: '/src/assets/images/article_cloud_servers_1791327093975.jpg' },
  { name: 'Cybersecurity Hacker', url: '/src/assets/images/article_cybersecurity_1791327104374.jpg' },
  { name: 'Futuristic AI Head', url: '/src/assets/images/article_ai_robot_1791327113943.jpg' },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onLogout,
  currentUser,
  categories,
  onRefreshData,
  token,
}) => {
  type Section = 'dashboard' | 'articles' | 'ai-content' | 'editor' | 'categories' | 'tags' | 'media' | 'newsletter' | 'settings';
  const [activeSection, setActiveSection] = useState<Section>('dashboard');

  // Stats & Data
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [analyticsSummary, setAnalyticsSummary] = useState<AnalyticsSummary | null>(null);
  const [allArticles, setAllArticles] = useState<Article[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Editor Form State
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formExcerpt, setFormExcerpt] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formBlocks, setFormBlocks] = useState<ContentBlock[]>([
    {
      id: 'blk_initial_1',
      type: 'paragraph',
      text: 'Write your technical publication content here or add rich content blocks.',
    },
  ]);
  const [formImage, setFormImage] = useState(SAMPLE_MEDIA[0].url);
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formIsFeatured, setFormIsFeatured] = useState(false);
  const [formSeoTitle, setFormSeoTitle] = useState('');
  const [formSeoDescription, setFormSeoDescription] = useState('');
  const [formVerificationNotes, setFormVerificationNotes] = useState<string[]>([]);
  const [formResearchSources, setFormResearchSources] = useState<any[]>([]);
  const [formMediaSuggestions, setFormMediaSuggestions] = useState<any[]>([]);

  // Filter and Error States
  const [adminError, setAdminError] = useState<string | null>(null);
  const [articleFilter, setArticleFilter] = useState<'all' | 'published' | 'draft'>('all');

  // Cloudinary State
  const [cloudinaryStatus, setCloudinaryStatus] = useState<CloudinaryStatus | null>(null);
  const [uploadingFeatured, setUploadingFeatured] = useState(false);
  const [uploadingToLibrary, setUploadingToLibrary] = useState(false);
  const [uploadedMedia, setUploadedMedia] = useState<{ name: string; url: string }[]>([]);

  const handleFeaturedImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFeatured(true);
    setFeedback(null);
    try {
      const res = await uploadToCloudinary(file, token);
      setFormImage(res.secure_url);
      setFeedback({
        type: 'success',
        message: 'Featured image uploaded to Cloudinary successfully!',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to upload featured image to Cloudinary.',
      });
    } finally {
      setUploadingFeatured(false);
      e.target.value = '';
    }
  };

  const handleLibraryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingToLibrary(true);
    setFeedback(null);
    try {
      const res = await uploadToCloudinary(file, token);
      setUploadedMedia((prev) => [{ name: file.name, url: res.secure_url }, ...prev]);
      setFeedback({
        type: 'success',
        message: 'Image added to session library successfully!',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to upload image.',
      });
    } finally {
      setUploadingToLibrary(false);
      e.target.value = '';
    }
  };

  // Category & Tag Creation Form State
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Fetch admin data
  const loadAdminData = async () => {
    setLoading(true);
    setAdminError(null);
    try {
      const [statsData, articlesRes, tagsData, subsData, analyticsData] = await Promise.all([
        api.getDashboardStats(token),
        api.getArticles({ status: 'all' }, token),
        api.getTags(),
        api.getSubscribers(token),
        api.getAnalyticsSummary(token),
      ]);
      setStats(statsData);
      setAllArticles(articlesRes.data);
      setAllTags(tagsData);
      setSubscribers(subsData);
      setAnalyticsSummary(analyticsData);
      getCloudinaryStatus(token).then(setCloudinaryStatus).catch(() => {});
    } catch (err: any) {
      console.error('Failed to load admin data:', err);
      setAdminError(err.message || 'We could not load administrative records. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [token]);

  // Handle auto-slug on title change
  const handleTitleChange = (val: string) => {
    setFormTitle(val);
    if (!editingArticleId) {
      const slugVal = val
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setFormSlug(slugVal);
    }
  };

  // Open Editor for New Article
  const handleOpenNew = () => {
    setEditingArticleId(null);
    setFormTitle('');
    setFormSlug('');
    setFormExcerpt('');
    const defaultBlocks: ContentBlock[] = [
      {
        id: generateBlockId(),
        type: 'paragraph',
        text: 'In this technical walkthrough, we break down core architectural requirements, key performance metrics, and modern engineering patterns.',
      },
      {
        id: generateBlockId(),
        type: 'heading',
        level: 2,
        text: 'Architectural Overview',
      },
      {
        id: generateBlockId(),
        type: 'paragraph',
        text: 'Systems built on modern event-driven primitives guarantee low latency and clean component separation.',
      },
      {
        id: generateBlockId(),
        type: 'code',
        language: 'typescript',
        code: '// Production TypeScript Implementation\nexport function processPipeline<T>(items: T[]): T[] {\n  return items.filter(Boolean);\n}',
      },
      {
        id: generateBlockId(),
        type: 'heading',
        level: 2,
        text: 'Video Walkthrough & Implementation',
      },
      {
        id: generateBlockId(),
        type: 'youtube',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        videoId: 'dQw4w9WgXcQ',
        caption: 'Watch the step-by-step video overview.',
      },
    ];
    setFormBlocks(defaultBlocks);
    setFormContent(serializeBlocksToContent(defaultBlocks));
    setFormImage(SAMPLE_MEDIA[0].url);
    setFormCategoryId(categories[0]?.id || '');
    setFormTags('AI, Engineering, Production');
    setFormIsFeatured(false);
    setFormSeoTitle('');
    setFormSeoDescription('');
    setFormVerificationNotes([]);
    setFormResearchSources([]);
    setFormMediaSuggestions([]);
    setActiveSection('editor');
  };

  // Open Editor for Existing Article
  const handleOpenEdit = (art: Article) => {
    setEditingArticleId(art.id);
    setFormTitle(art.title);
    setFormSlug(art.slug);
    setFormExcerpt(art.excerpt);
    const blocksToUse =
      art.blocks && Array.isArray(art.blocks) && art.blocks.length > 0
        ? art.blocks
        : parseContentToBlocks(art.content);
    setFormBlocks(blocksToUse);
    setFormContent(art.content);
    setFormImage(art.featured_image);
    setFormCategoryId(art.category_id);
    setFormTags(art.tags.map((t) => t.name).join(', '));
    setFormIsFeatured(art.is_featured);
    setFormSeoTitle(art.seo_title || '');
    setFormSeoDescription(art.seo_description || '');
    setFormVerificationNotes(art.verification_notes || []);
    setFormResearchSources(art.research_sources || []);
    setFormMediaSuggestions(art.media_suggestions || []);
    setActiveSection('editor');
  };

  // Save Article (Draft or Publish)
  const handleSaveArticle = async (status: 'draft' | 'published') => {
    if (!formTitle.trim()) {
      setFeedback({ type: 'error', message: 'Article title is required.' });
      return;
    }
    if (!formBlocks || formBlocks.length === 0) {
      setFeedback({ type: 'error', message: 'Article content cannot be empty.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const serializedContent = serializeBlocksToContent(formBlocks);
    const tagsArray = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const targetCatId = formCategoryId || categories[0]?.id;
    const selectedCategory = categories.find((c) => c.id === targetCatId) || categories[0];

    const payload = {
      title: formTitle.trim(),
      slug: formSlug.trim() || undefined,
      excerpt: formExcerpt.trim() || formTitle.trim(),
      content: serializedContent,
      blocks: formBlocks,
      featured_image: formImage,
      category_id: selectedCategory?.id || targetCatId,
      category: selectedCategory,
      status,
      is_featured: formIsFeatured,
      seo_title: formSeoTitle.trim() || undefined,
      seo_description: formSeoDescription.trim() || undefined,
      tags: tagsArray,
    };

    try {
      if (editingArticleId) {
        await api.updateArticle(editingArticleId, payload, token);
        setFeedback({
          type: 'success',
          message: status === 'published' ? 'Article updated and published!' : 'Draft updated successfully!',
        });
      } else {
        const created = await api.createArticle(payload, token);
        setFeedback({
          type: 'success',
          message:
            status === 'published'
              ? `Published! Publicly accessible at /blog/${created.slug}`
              : 'Article saved as draft (hidden from public view).',
        });
      }

      await loadAdminData();
      onRefreshData();
      setTimeout(() => {
        setActiveSection('articles');
      }, 1200);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Operation failed.' });
    } finally {
      setSaving(false);
    }
  };

  // Delete Article
  const handleDeleteArticle = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) return;

    try {
      await api.deleteArticle(id, token);
      setFeedback({ type: 'success', message: 'Article deleted.' });
      await loadAdminData();
      onRefreshData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete.' });
    }
  };

  // Create Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    try {
      await api.createCategory({ name: newCatName.trim(), description: newCatDesc.trim() }, token);
      setNewCatName('');
      setNewCatDesc('');
      setFeedback({ type: 'success', message: 'Category added to publication.' });
      await loadAdminData();
      onRefreshData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to create category.' });
    }
  };

  return (
    <div className="w-full space-y-6 pb-20 animate-fade-in">
      {/* 1. Header Bar */}
      <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
            CWK
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
              CodeWithKakes CMS Dashboard
            </h1>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Logged in as <span className="font-semibold text-slate-700 dark:text-neutral-200">{currentUser.name}</span> ({currentUser.role})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onNavigate('/')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-neutral-900 text-slate-600 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Public Website</span>
          </button>

          <button
            onClick={handleOpenNew}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Article</span>
          </button>

          <button
            onClick={onLogout}
            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Feedback Notification */}
      {feedback && (
        <div
          className={`p-3.5 rounded-lg text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* 3. Navigation Tabs (Phase 4: Dashboard, Articles, Categories, Tags, Media, Newsletter, Settings) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-neutral-900 text-xs font-semibold scrollbar-none">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'articles', label: `Articles (${allArticles.length})`, icon: FileText },
          { id: 'ai-content', label: 'AI Content Studio', icon: Sparkles },
          { id: 'editor', label: editingArticleId ? 'Edit Article' : 'Editor', icon: Edit },
          { id: 'categories', label: `Categories (${categories.length})`, icon: FolderTree },
          { id: 'tags', label: `Tags (${allTags.length})`, icon: TagIcon },
          { id: 'media', label: 'Media', icon: ImageIcon },
          { id: 'newsletter', label: `Newsletter (${subscribers.length})`, icon: Mail },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as Section)}
              className={`px-3 py-2 rounded-lg flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Error state if failed to load */}
      {adminError && !stats && (
        <ErrorState
          title="Admin sync failed"
          message="We couldn't load administrative records. Please try again."
          onRetry={loadAdminData}
          actionLabel="Try again"
        />
      )}

      {/* --- SECTION 1: DASHBOARD OVERVIEW (Phase 4) --- */}
      {activeSection === 'dashboard' && (
        loading ? (
          <div className="space-y-6">
            <DashboardStatsSkeleton />
            <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl overflow-hidden p-4 shadow-xs">
              <TableSkeleton rows={4} />
            </div>
          </div>
        ) : stats && stats.total_articles === 0 ? (
          <EmptyState
            title="No articles yet"
            description="Create your first article to get started."
            icon={FileText}
            actionLabel="Create Article"
            onAction={handleOpenNew}
          />
        ) : stats ? (
          <div className="space-y-6">
            {/* Statistics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Total Articles
                </span>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {stats.total_articles}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
                <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider block">
                  Published
                </span>
                <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
                  {stats.published_articles}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
                <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider block">
                  Drafts
                </span>
                <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                  {stats.draft_articles}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
                <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider block">
                  Total Views
                </span>
                <p className="text-2xl font-bold text-blue-600 mt-1 tabular-nums">
                  {stats.total_views.toLocaleString()}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
                <span className="text-[11px] font-semibold text-cyan-600 uppercase tracking-wider block">
                  Unique Visitors
                </span>
                <p className="text-2xl font-bold text-cyan-600 mt-1 tabular-nums">
                  {analyticsSummary?.unique_visitors !== undefined
                    ? analyticsSummary.unique_visitors.toLocaleString()
                    : 0}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black col-span-2 sm:col-span-1">
                <span className="text-[11px] font-semibold text-purple-600 uppercase tracking-wider block">
                  Subscribers
                </span>
                <p className="text-2xl font-bold text-purple-600 mt-1 tabular-nums">
                  {stats.total_subscribers}
                </p>
              </div>
            </div>

            {/* Recent Articles Table */}
            <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-100 dark:border-neutral-900 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recent Articles
                </h3>
                <button
                  onClick={() => setActiveSection('articles')}
                  className="text-xs text-blue-600 hover:underline cursor-pointer"
                >
                  View all articles →
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-neutral-900/60 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Title</th>
                      <th className="py-2.5 px-4 font-semibold">Category</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold">Views</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {stats.recent_articles.map((art) => (
                      <tr key={art.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white max-w-xs truncate">
                          {art.title}
                        </td>
                        <td className="py-3 px-4 text-slate-500">{art.category.name}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              art.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                          >
                            {art.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-slate-500">
                          {art.views.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleOpenEdit(art)}
                            className="text-blue-600 hover:underline font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null
      )}

      {/* --- SECTION 2: ARTICLES MANAGEMENT (Phase 5) --- */}
      {activeSection === 'articles' && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 dark:border-neutral-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                All Publications & Articles
              </h3>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-neutral-900 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  onClick={() => setArticleFilter('all')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    articleFilter === 'all'
                      ? 'bg-white dark:bg-black text-blue-600 shadow-2xs'
                      : 'text-slate-600 dark:text-neutral-400'
                  }`}
                >
                  All ({allArticles.length})
                </button>
                <button
                  onClick={() => setArticleFilter('published')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    articleFilter === 'published'
                      ? 'bg-white dark:bg-black text-emerald-600 shadow-2xs'
                      : 'text-slate-600 dark:text-neutral-400'
                  }`}
                >
                  Published ({allArticles.filter((a) => a.status === 'published').length})
                </button>
                <button
                  onClick={() => setArticleFilter('draft')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    articleFilter === 'draft'
                      ? 'bg-white dark:bg-black text-amber-600 shadow-2xs'
                      : 'text-slate-600 dark:text-neutral-400'
                  }`}
                >
                  Drafts ({allArticles.filter((a) => a.status === 'draft').length})
                </button>
              </div>
            </div>

            <button
              onClick={handleOpenNew}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer shrink-0"
            >
              + Create Article
            </button>
          </div>

          {loading ? (
            <div className="p-4">
              <TableSkeleton rows={6} />
            </div>
          ) : allArticles.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No articles yet"
                description="Create your first article to get started."
                icon={FileText}
                actionLabel="Create Article"
                onAction={handleOpenNew}
              />
            </div>
          ) : allArticles.filter((a) => (articleFilter === 'all' ? true : a.status === articleFilter)).length === 0 ? (
            <div className="p-8">
              <EmptyState
                title={articleFilter === 'draft' ? 'No drafts yet' : 'No published articles yet'}
                description={
                  articleFilter === 'draft'
                    ? 'All your stories are currently published.'
                    : 'Drafted stories will appear here when published.'
                }
                icon={FileText}
                actionLabel="Create Article"
                onAction={handleOpenNew}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-neutral-900/60 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Article</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Author</th>
                    <th className="py-3 px-4 font-semibold">Views</th>
                    <th className="py-3 px-4 font-semibold">Published</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allArticles
                    .filter((a) => (articleFilter === 'all' ? true : a.status === articleFilter))
                    .map((art) => (
                      <tr key={art.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={art.featured_image}
                              alt={art.title}
                              className="w-10 h-10 rounded-md object-cover bg-slate-100 shrink-0"
                            />
                            <div className="min-w-0 max-w-sm">
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {art.title}
                              </p>
                              <span className="text-[11px] text-slate-400 font-mono">
                                /blog/{art.slug}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-neutral-300">
                          {art.category.name}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                              art.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                          >
                            {art.status === 'published' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            {art.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-neutral-400">
                          {art.author.name}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-slate-600 dark:text-neutral-400">
                          {art.views.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {art.published_at
                            ? new Date(art.published_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                              })
                            : 'Draft'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {art.status === 'published' && (
                              <button
                                onClick={() => onNavigate(`/blog/${art.slug}`)}
                                className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                                title="View public page"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenEdit(art)}
                              className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                              title="Edit article"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteArticle(art.id, art.title)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Delete article"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* --- SECTION: AI CONTENT STUDIO --- */}
      {activeSection === 'ai-content' && (
        <AiContentStudio
          categories={categories}
          token={token}
          onOpenDraft={(draft) => {
            handleOpenEdit(draft);
          }}
          onRefreshArticles={loadAdminData}
        />
      )}

      {/* --- SECTION 3: ARTICLE EDITOR (Phase 6) --- */}
      {activeSection === 'editor' && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 sm:p-7 space-y-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-neutral-900">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingArticleId ? 'Edit Article' : 'Compose New Article'}
              </h3>
              <p className="text-xs text-slate-500">
                {editingArticleId ? `Editing /blog/${formSlug}` : 'Publish immediately or save as an internal draft.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('ai-content')}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 dark:bg-red-950/40 border border-blue-200 dark:border-red-900/60 text-blue-700 dark:text-red-400 hover:bg-blue-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer flex items-center gap-1.5"
                title="Open AI Content Studio to draft with research"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate with AI</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveArticle('draft')}
                disabled={saving}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => handleSaveArticle('published')}
                disabled={saving}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{saving ? 'Publishing...' : 'Publish Article'}</span>
              </button>
            </div>
          </div>

          {/* AI Research & Editorial Check (Section 41) */}
          {(formVerificationNotes.length > 0 || formResearchSources.length > 0) && (
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-300">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-500" />
                  <span>EDITORIAL CHECK & RESEARCH VERIFICATION</span>
                </div>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200">
                  AI Generated Draft
                </span>
              </div>

              {formVerificationNotes.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-400 block">
                    Facts to Verify Before Publishing:
                  </span>
                  <ul className="space-y-1 text-xs text-amber-900 dark:text-amber-200">
                    {formVerificationNotes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {formResearchSources.length > 0 && (
                <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/40 text-xs">
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-400 block mb-1">
                    Research Sources Used ({formResearchSources.length}):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {formResearchSources.map((src: any, idx: number) => (
                      <a
                        key={idx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-neutral-900 border border-amber-200 dark:border-neutral-800 text-[11px] text-slate-800 dark:text-neutral-200 hover:text-blue-600 dark:hover:text-red-400 transition-colors"
                      >
                        <span className="font-medium truncate max-w-[150px]">{src.title || src.domain}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Details (Col 1 & 2) */}
            <div className="lg:col-span-2 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. How to Build Autonomous AI Agents with TypeScript"
                  value={formTitle}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  URL Slug (/blog/[slug]) *
                </label>
                <input
                  type="text"
                  placeholder="how-to-build-autonomous-ai-agents-with-typescript"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Excerpt *
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief summary displayed on cards..."
                  value={formExcerpt}
                  onChange={(e) => setFormExcerpt(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                />
              </div>

              {/* Rich Block Editor (Phase 8: Content Blocks & Rich Media) */}
              <div className="pt-2">
                <BlockEditor
                  blocks={formBlocks}
                  onChange={setFormBlocks}
                  sampleMedia={SAMPLE_MEDIA}
                  token={token}
                />
              </div>

              {/* SEO Meta Box */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-neutral-950 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Search Engine Optimization & Social Sharing
                  </span>
                  <span className="text-[10px] bg-blue-100 dark:bg-red-950/50/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded font-medium">
                    Live SEO Preview
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                      SEO Title (Defaults to article title)
                    </label>
                    <input
                      type="text"
                      value={formSeoTitle}
                      onChange={(e) => setFormSeoTitle(e.target.value)}
                      placeholder="e.g. Building Autonomous AI Agents"
                      className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                      SEO Description (Defaults to excerpt)
                    </label>
                    <input
                      type="text"
                      value={formSeoDescription}
                      onChange={(e) => setFormSeoDescription(e.target.value)}
                      placeholder="Meta description for search and social cards..."
                      className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Live Previews Container */}
                <div className="pt-2 border-t border-slate-200 dark:border-neutral-900 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 1. Google / Search Engine Preview */}
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-black space-y-1 text-left">
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 dark:text-neutral-500 block mb-1">
                      Google / Search Result Preview
                    </span>
                    <div className="text-[11px] text-slate-600 dark:text-neutral-400 truncate">
                      https://codewithkakes.com › blog › {formSlug || 'article-slug'}
                    </div>
                    <div className="text-sm font-semibold text-blue-700 dark:text-red-400 line-clamp-1 hover:underline cursor-pointer">
                      {formSeoTitle || formTitle || 'Article Title'} | CodeWithKakes
                    </div>
                    <div className="text-xs text-slate-600 dark:text-neutral-300 line-clamp-2 leading-snug">
                      {formSeoDescription || formExcerpt || 'Article summary description will appear here in Google search result cards...'}
                    </div>
                  </div>

                  {/* 2. Social Share Card Preview (WhatsApp / Telegram / Facebook / X) */}
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-black text-left overflow-hidden">
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 dark:text-neutral-500 block mb-1">
                      Social Share Card Preview (WhatsApp / X / Telegram)
                    </span>
                    <div className="rounded-md border border-slate-200 dark:border-neutral-900 overflow-hidden bg-slate-50 dark:bg-black">
                      <div className="aspect-[16/9] w-full bg-slate-200 dark:bg-neutral-900 overflow-hidden relative">
                        <img
                          src={formImage || '/kakes_david.jpeg'}
                          alt={formTitle || 'Article'}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/kakes_david.jpeg';
                          }}
                        />
                      </div>
                      <div className="p-2.5 space-y-1">
                        <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block">
                          CODEWITHKAKES.COM
                        </span>
                        <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                          {formSeoTitle || formTitle || 'Article Title'} | CodeWithKakes
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-2 leading-tight">
                          {formSeoDescription || formExcerpt || 'Article description text will render on social cards.'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar Settings (Col 3) */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Category *
                </label>
                <select
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                    Featured Image URL
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-red-950/60/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-red-900 rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-2xs">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingFeatured ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingFeatured}
                      onChange={handleFeaturedImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  placeholder="Paste image URL here"
                  value={formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white mb-2"
                />

                <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-900 mb-2">
                  <img
                    src={formImage}
                    alt="Preview"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>

                <div className="text-[10px] text-slate-500 mb-1 font-semibold">Or pick sample asset:</div>
                <div className="grid grid-cols-2 gap-1">
                  {SAMPLE_MEDIA.map((m) => (
                    <button
                      key={m.url}
                      type="button"
                      onClick={() => setFormImage(m.url)}
                      className="text-[10px] p-1 border rounded text-left truncate hover:border-blue-500 cursor-pointer text-slate-600 dark:text-neutral-300"
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="AI, DevTools, Python, Security, Tutorials"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-neutral-900/40">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800 dark:text-neutral-200">
                  <input
                    type="checkbox"
                    checked={formIsFeatured}
                    onChange={(e) => setFormIsFeatured(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Mark as Featured (Hero Section)</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- SECTION 4: CATEGORIES MANAGEMENT --- */}
      {activeSection === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
              Database-Driven Categories
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {categories.map((cat) => (
                <div key={cat.id} className="py-3 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {cat.name}
                    </span>
                    <p className="text-xs text-slate-500 mt-0.5">{cat.description}</p>
                    <span className="text-[10px] text-blue-600 font-mono">
                      /category/{cat.slug}
                    </span>
                  </div>
                  <button
                    onClick={() => onNavigate(`/category/${cat.slug}`)}
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    View Page →
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Add New Category
            </h3>
            <form onSubmit={handleCreateCategory} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Distributed Systems"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Short description..."
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Save Category
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- SECTION 5: TAGS --- */}
      {activeSection === 'tags' && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Tags in Database ({allTags.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {allTags.map((tag) => (
              <span
                key={tag.id}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-neutral-900 text-slate-800 dark:text-neutral-200 text-xs font-medium"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* --- SECTION 6: MEDIA --- */}
      {activeSection === 'media' && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Media Library & Featured Image Assets
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Manage and upload visual assets for your technical publications.</p>
            </div>
            
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-sm">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingToLibrary ? 'Uploading...' : 'Upload to Library'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingToLibrary}
                onChange={handleLibraryImageUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {/* User Uploaded Media */}
            {uploadedMedia.map((item, idx) => (
              <div
                key={`user-${idx}`}
                className="group relative rounded-xl border-2 border-blue-100 dark:border-red-900/30 overflow-hidden bg-white dark:bg-neutral-900/40 p-2 transition-all hover:shadow-md"
              >
                <div className="aspect-[16/10] w-full rounded-lg overflow-hidden mb-2 relative">
                  <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-blue-600/10 dark:bg-red-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
                <div className="flex items-center gap-1.5 mt-1">
                   <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 dark:bg-red-950/40 dark:text-red-400 font-bold uppercase tracking-wider">New Upload</span>
                   <button 
                    onClick={() => {
                      navigator.clipboard.writeText(item.url);
                      setFeedback({ type: 'success', message: 'Image URL copied to clipboard!' });
                    }}
                    className="text-[10px] text-slate-400 hover:text-blue-600 dark:hover:text-red-400 transition-colors ml-auto flex items-center gap-1"
                   >
                     <LinkIcon className="w-2.5 h-2.5" />
                     Copy URL
                   </button>
                </div>
              </div>
            ))}

            {/* Sample/Default Media */}
            {SAMPLE_MEDIA.map((item) => (
              <div
                key={item.url}
                className="group rounded-xl border border-slate-200 dark:border-neutral-900 overflow-hidden bg-slate-50 dark:bg-neutral-900/40 p-2 transition-all hover:bg-slate-100 dark:hover:bg-neutral-800/40"
              >
                <div className="aspect-[16/10] w-full rounded-lg overflow-hidden mb-2">
                  <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(item.url);
                    setFeedback({ type: 'success', message: 'Asset URL copied to clipboard!' });
                  }}
                  className="text-[10px] text-slate-400 hover:text-blue-600 dark:hover:text-red-400 transition-colors mt-1 flex items-center gap-1"
                >
                  <LinkIcon className="w-2.5 h-2.5" />
                  Copy URL
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- SECTION 7: NEWSLETTER SUBSCRIBERS --- */}
      {activeSection === 'newsletter' && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Newsletter Subscribers
              </h3>
              <p className="text-xs text-slate-500">Collected from public subscription cards and modals.</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 dark:bg-red-950/60 dark:text-red-300">
              {subscribers.length} total
            </span>
          </div>

          {loading ? (
            <div className="p-2">
              <TableSkeleton rows={4} />
            </div>
          ) : subscribers.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No subscribers yet"
                description="Subscribers will appear here when people join your newsletter."
                icon={Mail}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-neutral-900 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Email</th>
                    <th className="py-2.5 px-3 font-semibold">Name</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Subscribed Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-900">
                  {subscribers.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                        {sub.email}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{sub.name || '—'}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {new Date(sub.subscribed_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* --- SECTION 8: SETTINGS --- */}
      {activeSection === 'settings' && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Publication Settings & Privacy
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage database sync, SEO protocols, and privacy compliance.
            </p>
          </div>

          {/* Gemini AI Content Studio Configuration Card */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-neutral-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-red-500" />
                <span>Gemini AI Content Engine</span>
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Key: GEMINI_KEY
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
              Automated topic research with live Google Search Grounding and structured article drafting uses your Gemini key configured via the environment variable <code className="text-[11px] bg-slate-200 dark:bg-neutral-900 px-1 py-0.5 rounded font-mono font-bold text-red-600 dark:text-red-400">GEMINI_KEY</code>:
            </p>
            <div className="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-[11px] space-y-1 overflow-x-auto select-all">
              <div><span className="text-red-400">GEMINI_KEY</span>="your_gemini_api_key"</div>
            </div>
          </div>

          {/* Cloudinary Integration Status Card */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-neutral-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                <span>Cloudinary Media CDN Storage</span>
              </span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                  cloudinaryStatus?.configured
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}
              >
                {cloudinaryStatus?.configured
                  ? `Active (${cloudinaryStatus.cloudName})`
                  : 'Configuration Needed'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
              To enable server-side signed media uploads directly to Cloudinary, add your Cloudinary credentials as environment variables in AI Studio Secrets:
            </p>
            <div className="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-[11px] space-y-1 overflow-x-auto select-all">
              <div><span className="text-blue-400">CLOUDINARY_CLOUD_NAME</span>="your_cloud_name"</div>
              <div><span className="text-blue-400">CLOUDINARY_API_KEY</span>="your_api_key"</div>
              <div><span className="text-blue-400">CLOUDINARY_API_SECRET</span>="your_api_secret"</div>
            </div>
          </div>

          {/* Cookie Consent & Privacy Compliance Card */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-neutral-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Cookie Consent & Privacy Architecture
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Active Policy v{CURRENT_CONSENT_VERSION}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
              CodeWithKakes enforces a zero-tracking default policy. Optional analytics remain deactivated until a visitor explicitly clicks "Accept Cookies". Choices are stored in compliant cookies (<code className="text-[11px] bg-slate-200 dark:bg-neutral-900 px-1 py-0.5 rounded font-mono">cookie_consent</code>, <code className="text-[11px] bg-slate-200 dark:bg-neutral-900 px-1 py-0.5 rounded font-mono">cookie_consent_version</code>).
            </p>
            <div className="pt-1 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Test banner re-prompt in this browser:
              </span>
              <button
                type="button"
                onClick={() => {
                  resetCookieConsent();
                  setFeedback({
                    type: 'success',
                    message: 'Consent cookies reset. The consent banner will appear on the next public page visit.',
                  });
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Reset My Consent Choice
              </button>
            </div>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-neutral-400">
            <div className="p-3 rounded-lg border border-slate-200 dark:border-neutral-900 bg-slate-50 dark:bg-neutral-900/40">
              <span className="font-semibold text-slate-800 dark:text-neutral-200 block">Database Engine</span>
              <span>Google Firebase Firestore (Real-time NoSQL)</span>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-neutral-900 bg-slate-50 dark:bg-neutral-900/40">
              <span className="font-semibold text-slate-800 dark:text-neutral-200 block">Publication Name</span>
              <span>CodeWithKakes</span>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-neutral-900 bg-slate-50 dark:bg-neutral-900/40">
              <span className="font-semibold text-slate-800 dark:text-neutral-200 block">Sitemap XML</span>
              <a href="/sitemap.xml" target="_blank" className="text-blue-600 dark:text-red-400 hover:underline">/sitemap.xml</a>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-neutral-900 bg-slate-50 dark:bg-neutral-900/40">
              <span className="font-semibold text-slate-800 dark:text-neutral-200 block">Robots Protocol</span>
              <a href="/robots.txt" target="_blank" className="text-blue-600 dark:text-red-400 hover:underline">/robots.txt</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
