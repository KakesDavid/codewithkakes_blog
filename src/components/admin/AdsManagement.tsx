import React, { useState, useEffect } from 'react';
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  Copy,
  Trash2,
  Calendar,
  ExternalLink,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Clock,
  Eye,
  MousePointer,
  Sparkles,
  Search,
  Filter,
  Users,
  Settings as SettingsIcon,
  ShieldAlert,
  Layers,
  ChevronRight,
  ArrowUpRight,
  Check,
  Pencil,
} from 'lucide-react';
import { api } from '../../services/api';
import { handleAdImageError } from '../../utils/adImages';
import {
  AdCampaign,
  Advertiser,
  AdAsset,
  AdsDashboardMetrics,
  AdsSystemSettings,
  CampaignStatus,
  AdFormat,
  PlacementId,
  CarouselItem,
  AdKind,
} from '../../types/ads';
import { Category } from '../../types/blog';
import { TableSkeleton } from '../common/Skeletons';
import { EmptyState } from '../common/EmptyState';
import { uploadToCloudinary } from '../../services/cloudinary';

interface AdsManagementProps {
  token: string;
  categories: Category[];
  onNavigateSite?: (path: string) => void;
}

type TabKey = 'overview' | 'campaigns' | 'advertisers' | 'create-campaign' | 'analytics' | 'assets' | 'settings';

/** ISO -> value for <input type="datetime-local"> in the admin's own time zone */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const AdsManagement: React.FC<AdsManagementProps> = ({ token, categories }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  // Core Data
  const [metrics, setMetrics] = useState<AdsDashboardMetrics | null>(null);
  const [campaigns, setCampaigns] = useState<AdCampaign[]>([]);
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [assets, setAssets] = useState<AdAsset[]>([]);
  const [settings, setSettings] = useState<AdsSystemSettings | null>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  // Loading & Feedback
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [campaignSearch, setCampaignSearch] = useState('');
  const [campaignStatusFilter, setCampaignStatusFilter] = useState('all');
  const [campaignPlacementFilter, setCampaignPlacementFilter] = useState('all');
  const [advertiserSearch, setAdvertiserSearch] = useState('');

  // Selected for Edit or Preview
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [previewCampaign, setPreviewCampaign] = useState<AdCampaign | null>(null);

  // Form State: Campaign
  const [formCampName, setFormCampName] = useState('');
  const [formAdvertiserId, setFormAdvertiserId] = useState('');
  const [formAdKind, setFormAdKind] = useState<AdKind>('sponsor');
  const [formFormat, setFormFormat] = useState<AdFormat>('banner');
  const [formPlacement, setFormPlacement] = useState<PlacementId>('homepage_top_banner');
  const [formStartAt, setFormStartAt] = useState('');
  const [formEndAt, setFormEndAt] = useState('');
  const [formStatus, setFormStatus] = useState<CampaignStatus>('draft');
  const [formDestUrl, setFormDestUrl] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formMobileImageUrl, setFormMobileImageUrl] = useState('');
  const [formCloudinaryId, setFormCloudinaryId] = useState('');
  const [formHeadline, setFormHeadline] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCtaLabel, setFormCtaLabel] = useState('Learn More');
  const [formAltText, setFormAltText] = useState('');
  const [formSponsoredLabel, setFormSponsoredLabel] = useState('Sponsored');
  const [formPrice, setFormPrice] = useState<number | ''>('');
  const [formPaymentStatus, setFormPaymentStatus] = useState<'unpaid' | 'paid'>('unpaid');
  const [formAdminNotes, setFormAdminNotes] = useState('');
  const [formPopupDelay, setFormPopupDelay] = useState(5);
  const [formPopupFrequencyHours, setFormPopupFrequencyHours] = useState(24);
  const [formCarouselItems, setFormCarouselItems] = useState<CarouselItem[]>([]);

  // Form State: Advertiser Modal / Form
  const [showNewAdvModal, setShowNewAdvModal] = useState(false);
  const [editingAdvId, setEditingAdvId] = useState<string | null>(null);
  const [newAdvName, setNewAdvName] = useState('');
  const [newAdvContact, setNewAdvContact] = useState('');
  const [newAdvEmail, setNewAdvEmail] = useState('');
  const [newAdvPhone, setNewAdvPhone] = useState('');
  const [newAdvWebsite, setNewAdvWebsite] = useState('');
  const [newAdvNotes, setNewAdvNotes] = useState('');

  // Creative Upload State
  const [uploadingImage, setUploadingImage] = useState(false);

  // Load All Ads Records
  const loadAdsData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [m, c, a, asts, s, an] = await Promise.all([
        api.getAdsDashboardMetrics(token),
        api.getAdCampaigns({}, token),
        api.getAdvertisers({ includeArchived: true }, token),
        api.getAdAssets({}, token),
        api.getAdsSettings(token),
        api.getAdAnalytics({ days: 30 }, token),
      ]);
      setMetrics(m);
      setCampaigns(c);
      setAdvertisers(a);
      setAssets(asts);
      setSettings(s);
      setAnalyticsData(an);
    } catch (err: any) {
      console.error('Failed to load ads data:', err);
      setFeedback({ type: 'error', message: err?.message || 'Failed to load advertising data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdsData();
  }, [token]);

  // Handle Quick Status Toggles (Pause / Resume / Approve)
  const handleToggleStatus = async (campaign: AdCampaign, newStatus: CampaignStatus) => {
    setActionLoading(true);
    try {
      await api.setAdCampaignStatus(campaign.id, newStatus, token);
      setFeedback({
        type: 'success',
        message: `Campaign "${campaign.name}" status updated to ${newStatus}.`,
      });
      await loadAdsData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Status update failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Campaign Duplication
  const handleDuplicate = async (campaignId: string) => {
    setActionLoading(true);
    try {
      const copy = await api.duplicateAdCampaign(campaignId, token);
      setFeedback({
        type: 'success',
        message: `Campaign duplicated as draft "${copy.name}".`,
      });
      await loadAdsData();
      setActiveTab('campaigns');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Duplication failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Campaign Deletion
  const handleDeleteCampaign = async (campaignId: string, campaignName: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete campaign "${campaignName}"?`)) return;
    setActionLoading(true);
    try {
      await api.deleteAdCampaign(campaignId, token);
      setFeedback({ type: 'success', message: 'Campaign deleted.' });
      await loadAdsData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Deletion failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Open Edit Campaign Form
  const handleOpenEdit = (camp: AdCampaign) => {
    setEditingCampaignId(camp.id);
    setFormCampName(camp.name);
    setFormAdvertiserId(camp.advertiser_id || '');
    setFormAdKind(camp.ad_kind || (camp.advertiser_id ? 'sponsor' : 'own'));
    setFormFormat(camp.ad_format);
    setFormPlacement(camp.placement_id);
    setFormStartAt(toLocalInput(camp.start_at));
    setFormEndAt(toLocalInput(camp.end_at));
    setFormStatus(camp.status);
    setFormDestUrl(camp.destination_url);
    setFormImageUrl(camp.image_url);
    setFormMobileImageUrl(camp.mobile_image_url || '');
    setFormCloudinaryId(camp.cloudinary_public_id || '');
    setFormHeadline(camp.headline || '');
    setFormDescription(camp.description || '');
    setFormCtaLabel(camp.cta_label || 'Learn More');
    setFormAltText(camp.alt_text || '');
    setFormSponsoredLabel(camp.sponsored_label || 'Sponsored');
    setFormPrice(camp.agreed_price !== undefined ? camp.agreed_price : '');
    setFormPaymentStatus(camp.payment_status === 'paid' ? 'paid' : 'unpaid');
    setFormAdminNotes(camp.admin_notes || '');
    setFormPopupDelay(camp.popup_delay_seconds || 5);
    setFormPopupFrequencyHours(camp.popup_frequency_cap_hours || 24);
    setFormCarouselItems(camp.carousel_items || []);
    setActiveTab('create-campaign');
  };

  // Open New Campaign Form
  const handleOpenNew = () => {
    setEditingCampaignId(null);
    setFormCampName('');
    setFormAdvertiserId(advertisers[0]?.id || '');
    setFormAdKind('sponsor');
    setFormFormat('banner');
    setFormPlacement('homepage_top_banner');
    const now = new Date();
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    setFormStartAt(toLocalInput(now.toISOString()));
    setFormEndAt(toLocalInput(in30Days.toISOString()));
    setFormStatus('draft');
    setFormDestUrl('');
    setFormImageUrl('');
    setFormMobileImageUrl('');
    setFormCloudinaryId('');
    setFormHeadline('');
    setFormDescription('');
    setFormCtaLabel('Learn More');
    setFormAltText('');
    setFormSponsoredLabel('Sponsored');
    setFormPrice('');
    setFormPaymentStatus('unpaid');
    setFormAdminNotes('');
    setFormPopupDelay(5);
    setFormPopupFrequencyHours(24);
    setFormCarouselItems([]);
    setActiveTab('create-campaign');
  };

  // Upload Creative to Cloudinary via server-side endpoint
  const handleUploadCreative = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setFeedback(null);
    try {
      const res = await uploadToCloudinary(file, token);
      setFormImageUrl(res.secure_url);
      setFormCloudinaryId(res.public_id);
      setFeedback({ type: 'success', message: 'Creative uploaded to Cloudinary successfully.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Image upload failed.' });
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  // Save Campaign (Create or Edit)
  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCampName.trim() || !formStartAt || !formEndAt) {
      setFeedback({ type: 'error', message: 'Please enter a campaign name, start date, and end date.' });
      return;
    }

    if (formFormat !== 'carousel' && (!formDestUrl.trim() || !formImageUrl.trim())) {
      setFeedback({ type: 'error', message: 'Destination URL and creative image are required for banners.' });
      return;
    }

    if (formAdKind === 'sponsor' && !formAdvertiserId) {
      setFeedback({ type: 'error', message: 'Pick the advertiser who paid for this ad, or add a new one.' });
      return;
    }

    const startIso = new Date(formStartAt).toISOString();
    const endIso = new Date(formEndAt).toISOString();

    if (new Date(endIso) <= new Date(startIso)) {
      setFeedback({ type: 'error', message: 'End date must be after start date.' });
      return;
    }

    setActionLoading(true);
    setFeedback(null);

    const payload = {
      name: formCampName.trim(),
      advertiser_id: formAdKind === 'sponsor' ? formAdvertiserId : '',
      ad_kind: formAdKind,
      ad_format: formFormat,
      placement_id: formPlacement,
      start_at: startIso,
      end_at: endIso,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      status: formStatus,
      destination_url: formDestUrl.trim(),
      image_url: formImageUrl.trim(),
      mobile_image_url: formMobileImageUrl.trim() || undefined,
      cloudinary_public_id: formCloudinaryId.trim() || undefined,
      headline: formHeadline.trim() || undefined,
      description: formDescription.trim() || undefined,
      cta_label: formCtaLabel.trim() || 'Learn More',
      alt_text: formAltText.trim() || undefined,
      sponsored_label: formAdKind === 'affiliate' ? 'Affiliate' : formAdKind === 'own' ? 'From CodeWithKakes' : 'Sponsored',
      agreed_price: formPrice !== '' ? Number(formPrice) : undefined,
      currency: 'USD',
      payment_status: formPaymentStatus,
      admin_notes: formAdminNotes.trim() || undefined,
      popup_delay_seconds: formFormat === 'popup' ? Number(formPopupDelay) : undefined,
      popup_frequency_cap_hours: formFormat === 'popup' ? Number(formPopupFrequencyHours) : undefined,
      carousel_items: formFormat === 'carousel' ? formCarouselItems : undefined,
    };

    try {
      if (editingCampaignId) {
        await api.updateAdCampaign(editingCampaignId, payload, token);
        setFeedback({ type: 'success', message: 'Campaign updated successfully!' });
      } else {
        await api.createAdCampaign(payload, token);
        setFeedback({ type: 'success', message: 'Campaign created successfully!' });
      }
      await loadAdsData();
      setTimeout(() => setActiveTab('campaigns'), 800);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save campaign.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Edit Advertiser
  const handleEditAdvertiser = (adv: Advertiser) => {
    setEditingAdvId(adv.id);
    setNewAdvName(adv.name);
    setNewAdvContact(adv.contact_name || '');
    setNewAdvEmail(adv.email || '');
    setNewAdvPhone(adv.phone || '');
    setNewAdvWebsite(adv.website_url || '');
    setNewAdvNotes(adv.internal_notes || '');
    setShowNewAdvModal(true);
  };

  // Delete Advertiser
  const handleDeleteAdvertiser = async (adv: Advertiser) => {
    if (!window.confirm(`Are you sure you want to delete advertiser "${adv.name}"? This will delete the advertiser record permanently.`)) {
      return;
    }
    setActionLoading(true);
    setFeedback(null);
    try {
      await api.deleteAdvertiser(adv.id, token);
      setAdvertisers((prev) => prev.filter((a) => a.id !== adv.id));
      if (formAdvertiserId === adv.id) {
        setFormAdvertiserId('');
      }
      setFeedback({ type: 'success', message: `Advertiser "${adv.name}" deleted successfully.` });
      await loadAdsData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete advertiser.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Create or Update Advertiser
  const handleSaveAdvertiser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newAdvName.trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Advertiser name is required.' });
      return;
    }

    const cleanContact = newAdvContact.trim() || cleanName;
    const cleanEmail = newAdvEmail.trim() || `sponsor@${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'partner'}.com`;

    setActionLoading(true);
    setFeedback(null);
    try {
      if (editingAdvId) {
        const updated = await api.updateAdvertiser(
          editingAdvId,
          {
            name: cleanName,
            contact_name: cleanContact,
            email: cleanEmail,
            phone: newAdvPhone.trim() || undefined,
            website_url: newAdvWebsite.trim() || undefined,
            internal_notes: newAdvNotes.trim() || undefined,
          },
          token
        );
        setAdvertisers((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        setFeedback({ type: 'success', message: `Advertiser "${updated.name}" updated successfully.` });
      } else {
        const adv = await api.createAdvertiser(
          {
            name: cleanName,
            contact_name: cleanContact,
            email: cleanEmail,
            phone: newAdvPhone.trim() || undefined,
            website_url: newAdvWebsite.trim() || undefined,
            internal_notes: newAdvNotes.trim() || undefined,
          },
          token
        );
        setAdvertisers((prev) => [adv, ...prev]);
        setFeedback({ type: 'success', message: `Advertiser "${adv.name}" registered successfully.` });
        setFormAdvertiserId(adv.id);
      }
      setEditingAdvId(null);
      setNewAdvName('');
      setNewAdvContact('');
      setNewAdvEmail('');
      setNewAdvPhone('');
      setNewAdvWebsite('');
      setNewAdvNotes('');
      setShowNewAdvModal(false);
      await loadAdsData();
    } catch (err: any) {
      console.error('Save advertiser error:', err);
      setFeedback({ type: 'error', message: err.message || 'Failed to save advertiser.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Run Scheduled Asset Cleanup
  const handleRunCleanup = async () => {
    setActionLoading(true);
    try {
      const report = await api.runAdAssetCleanup(token);
      setFeedback({
        type: 'success',
        message: `Asset cleanup finished. Deleted: ${report.deleted_count}, Failed: ${report.failed_count}, Skipped: ${report.skipped_count}`,
      });
      await loadAdsData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Cleanup job failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Manual Asset Deletion with safety prompt
  const handleManualDeleteAsset = async (asset: AdAsset) => {
    if (!window.confirm(`Delete Cloudinary asset "${asset.cloudinary_public_id}"? This permanently destroys the image on CDN.`)) return;
    setActionLoading(true);
    try {
      await api.deleteAdAssetManual(asset.id, token);
      setFeedback({ type: 'success', message: 'Asset deleted from Cloudinary.' });
      await loadAdsData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Asset deletion failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Filtered Campaigns
  const filteredCampaigns = campaigns.filter((c) => {
    if (campaignStatusFilter !== 'all' && c.status !== campaignStatusFilter) return false;
    if (campaignPlacementFilter !== 'all' && c.placement_id !== campaignPlacementFilter) return false;
    if (campaignSearch.trim()) {
      const q = campaignSearch.toLowerCase().trim();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.headline && c.headline.toLowerCase().includes(q)) ||
        (c.advertiser && c.advertiser.name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in text-slate-900 dark:text-white">
      {/* 1. Header Bar */}
      <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-red-950/60 text-blue-600 dark:text-red-500 flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Direct Advertising & Sponsorships</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-red-950/60 text-blue-700 dark:text-red-400">
                Direct CMS Ads
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Direct-sold banner campaigns, sponsored carousels, popup modals, and safe automated Cloudinary cleanup.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRunCleanup}
            disabled={actionLoading}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer flex items-center gap-1.5"
            title="Recheck campaign expirations and delete eligible Cloudinary assets"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${actionLoading ? 'animate-spin' : ''}`} />
            <span>Run Asset Cleanup</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNew}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Campaign</span>
          </button>
        </div>
      </div>

      {/* 2. Feedback Notification */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium flex items-center justify-between border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* 3. Sub-Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-neutral-900 text-xs font-semibold scrollbar-none">
        {[
          { id: 'overview', label: 'Overview & Metrics', icon: TrendingUp },
          { id: 'campaigns', label: `Campaigns (${campaigns.length})`, icon: Megaphone },
          { id: 'advertisers', label: `Advertisers (${advertisers.length})`, icon: Users },
          { id: 'create-campaign', label: editingCampaignId ? 'Edit Campaign' : 'Compose Campaign', icon: Plus },
          { id: 'analytics', label: 'Detailed Analytics', icon: Eye },
          { id: 'assets', label: `Cloudinary Assets (${assets.length})`, icon: Layers },
          { id: 'settings', label: 'Ad Settings', icon: SettingsIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabKey)}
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

      {/* ============================================================== */}
      {/* TAB 1: OVERVIEW & REAL DATABASE METRICS                         */}
      {/* ============================================================== */}
      {activeTab === 'overview' && metrics && (
        <div className="space-y-6">
          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Campaigns
              </span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {metrics.total_campaigns}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider block">
                Active Campaigns
              </span>
              <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
                {metrics.active_campaigns}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider block">
                Total Impressions
              </span>
              <p className="text-2xl font-bold text-blue-600 mt-1 tabular-nums">
                {metrics.total_impressions.toLocaleString()}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-cyan-600 uppercase tracking-wider block">
                Total Clicks
              </span>
              <p className="text-2xl font-bold text-cyan-600 mt-1 tabular-nums">
                {metrics.total_clicks.toLocaleString()}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-purple-600 uppercase tracking-wider block">
                Overall CTR
              </span>
              <p className="text-2xl font-bold text-purple-600 mt-1 tabular-nums">
                {metrics.overall_ctr}%
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider block">
                Expiring Soon
              </span>
              <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                {metrics.approaching_expiration_count}
              </p>
            </div>
          </div>

          {/* Cloudinary Cleanup Health Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                  Expired Awaiting Grace Period
                </span>
                <p className="text-lg font-bold text-amber-900 dark:text-amber-200 mt-0.5">
                  {metrics.expired_awaiting_cleanup_count} campaigns
                </p>
              </div>
              <Clock className="w-5 h-5 text-amber-600" />
            </div>

            <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
                  Assets Scheduled for Deletion
                </span>
                <p className="text-lg font-bold text-blue-900 dark:text-blue-200 mt-0.5">
                  {metrics.assets_pending_deletion_count} creatives
                </p>
              </div>
              <Layers className="w-5 h-5 text-blue-600" />
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  Cleaned from Cloudinary
                </span>
                <p className="text-lg font-bold text-emerald-900 dark:text-emerald-200 mt-0.5">
                  {metrics.assets_deleted_count} creatives
                </p>
              </div>
              <ShieldAlert className="w-5 h-5 text-emerald-600" />
            </div>
          </div>

          {/* Recent Campaigns Overview Table */}
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 dark:border-neutral-900 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Direct Campaigns</h3>
              <button onClick={() => setActiveTab('campaigns')} className="text-xs text-blue-600 dark:text-red-400 hover:underline cursor-pointer">
                View all campaigns →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-neutral-900/60 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Campaign</th>
                    <th className="py-2.5 px-4 font-semibold">Advertiser</th>
                    <th className="py-2.5 px-4 font-semibold">Placement</th>
                    <th className="py-2.5 px-4 font-semibold">Schedule</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold">Impressions</th>
                    <th className="py-2.5 px-4 font-semibold">Clicks</th>
                    <th className="py-2.5 px-4 font-semibold">CTR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {campaigns.slice(0, 6).map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-neutral-900/40">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-xs truncate">
                        {c.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-neutral-300">
                        {c.advertiser?.name || 'Direct'}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {c.placement_id}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {c.start_at.split('T')[0]} to {c.end_at.split('T')[0]}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            c.status === 'active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : c.status === 'scheduled'
                              ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                              : c.status === 'paused'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-400'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-neutral-300">
                        {(c.impressions_count || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-neutral-300">
                        {(c.clicks_count || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-slate-900 dark:text-white">
                        {c.ctr || 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: CAMPAIGN DIRECTORY & MANAGEMENT                         */}
      {/* ============================================================== */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 p-4 rounded-xl shadow-xs">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search campaigns by title, headline, or sponsor..."
                value={campaignSearch}
                onChange={(e) => setCampaignSearch(e.target.value)}
                className="w-full text-xs bg-transparent border-none focus:outline-none text-slate-900 dark:text-white placeholder-slate-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={campaignStatusFilter}
                onChange={(e) => setCampaignStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-800 dark:text-neutral-200"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="scheduled">Scheduled</option>
                <option value="paused">Paused</option>
                <option value="draft">Draft</option>
                <option value="expired">Expired</option>
                <option value="completed">Completed</option>
              </select>

              <select
                value={campaignPlacementFilter}
                onChange={(e) => setCampaignPlacementFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-800 dark:text-neutral-200"
              >
                <option value="all">All Placements</option>
                <option value="homepage_top_banner">Homepage Top Banner</option>
                <option value="homepage_content_banner">Homepage Content Banner</option>
                <option value="homepage_sponsored_carousel">Homepage Carousel</option>
                <option value="article_top_banner">Article Top Banner</option>
                <option value="article_sidebar">Article Sidebar</option>
                <option value="article_in_content">Article In-Content</option>
                <option value="article_end_content">Article End Content</option>
                <option value="category_top_banner">Category Banner</option>
                <option value="global_popup">Global Popup Modal</option>
                <option value="sticky_anchor">Sticky Bottom Bar</option>
              </select>
            </div>
          </div>

          {/* Campaigns Table */}
          {filteredCampaigns.length === 0 ? (
            <div className="p-8 bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl">
              <EmptyState
                title="No campaigns found"
                description="Create a campaign or adjust search filters to view records."
                icon={Megaphone}
                actionLabel="Create Campaign"
                onAction={handleOpenNew}
              />
            </div>
          ) : (
            <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-neutral-900/60 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Creative & Title</th>
                      <th className="py-3 px-4 font-semibold">Advertiser</th>
                      <th className="py-3 px-4 font-semibold">Format & Placement</th>
                      <th className="py-3 px-4 font-semibold">Timeline</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Performance</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCampaigns.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-neutral-900/40">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {c.image_url ? (
                              <img
                                src={c.image_url}
                                alt={c.name}
                                onError={(e) => handleAdImageError(e, c.image_url)}
                                className="w-12 h-10 rounded-md object-cover bg-slate-100 shrink-0 border border-slate-200/60 dark:border-neutral-800"
                              />
                            ) : (
                              <div className="w-12 h-10 rounded-md bg-slate-100 dark:bg-neutral-900 flex items-center justify-center text-slate-400 shrink-0">
                                <Megaphone className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0 max-w-xs">
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {c.name}
                              </p>
                              {c.headline && (
                                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                                  {c.headline}
                                </p>
                              )}
                              <a
                                href={c.destination_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] text-blue-600 dark:text-red-400 font-mono truncate block hover:underline"
                              >
                                {c.destination_url}
                              </a>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-slate-700 dark:text-neutral-300 font-medium">
                          {c.advertiser?.name || 'Direct Sponsor'}
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-bold uppercase text-[10px] tracking-wider text-slate-800 dark:text-neutral-200 block">
                            {c.ad_format}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {c.placement_id}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 dark:text-neutral-400 space-y-0.5">
                          <div className="flex items-center gap-1 text-[11px]">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>{c.start_at.split('T')[0]} to {c.end_at.split('T')[0]}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                              c.status === 'active'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : c.status === 'scheduled'
                                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                                : c.status === 'paused'
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                : 'bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-400'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5 tabular-nums">
                            <span className="text-xs font-bold text-slate-900 dark:text-white block">
                              {(c.impressions_count || 0).toLocaleString()} impr
                            </span>
                            <span className="text-[11px] text-slate-500 block">
                              {(c.clicks_count || 0).toLocaleString()} clicks ({c.ctr || 0}%)
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {c.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(c, 'paused')}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-neutral-800 text-amber-600"
                                title="Pause campaign"
                              >
                                <Pause className="w-3.5 h-3.5" />
                              </button>
                            ) : c.status === 'paused' || c.status === 'draft' ? (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(c, 'active')}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-neutral-800 text-emerald-600"
                                title="Activate campaign"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => handleDuplicate(c.id)}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-neutral-800 text-slate-500"
                              title="Duplicate as new draft"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEdit(c)}
                              className="text-xs text-blue-600 hover:underline font-semibold px-1"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteCampaign(c.id, c.name)}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-neutral-800 text-rose-600"
                              title="Delete campaign"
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
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: ADVERTISERS MANAGEMENT                                  */}
      {/* ============================================================== */}
      {activeTab === 'advertisers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 p-4 rounded-xl shadow-xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Business Sponsors & Direct Advertisers</h3>
              <p className="text-xs text-slate-500">Secure record directory of companies purchasing advertising inventory.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingAdvId(null);
                setNewAdvName('');
                setNewAdvContact('');
                setNewAdvEmail('');
                setNewAdvPhone('');
                setNewAdvWebsite('');
                setNewAdvNotes('');
                setShowNewAdvModal(true);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Advertiser</span>
            </button>
          </div>

          {advertisers.length === 0 ? (
            <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-neutral-900 flex items-center justify-center mx-auto text-slate-400">
                <Users className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">No Advertisers Registered</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                You can create campaigns directly without an advertiser, or register sponsor businesses anytime you want.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingAdvId(null);
                  setNewAdvName('');
                  setNewAdvContact('');
                  setNewAdvEmail('');
                  setNewAdvPhone('');
                  setNewAdvWebsite('');
                  setNewAdvNotes('');
                  setShowNewAdvModal(true);
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Advertiser</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {advertisers.map((adv) => (
                <div
                  key={adv.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">{adv.name}</h4>
                        <span className="text-xs text-slate-500 block">{adv.contact_name}</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-neutral-900 text-slate-600">
                        {adv.campaign_count || 0} campaigns
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-600 dark:text-neutral-400">
                      <div className="truncate">Email: <a href={`mailto:${adv.email}`} className="text-blue-600 hover:underline">{adv.email}</a></div>
                      {adv.phone && <div>Phone: {adv.phone}</div>}
                      {adv.website_url && (
                        <div className="truncate">
                          Web: <a href={adv.website_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline truncate">{adv.website_url}</a>
                        </div>
                      )}
                    </div>

                    {adv.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 pt-2 border-t border-slate-100 dark:border-neutral-900">
                        {adv.description}
                      </p>
                    )}
                  </div>

                  {/* Actions: Edit and Delete Advertiser */}
                  <div className="pt-3 border-t border-slate-100 dark:border-neutral-900 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-mono">ID: {adv.id.slice(0, 10)}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditAdvertiser(adv)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900 text-slate-700 dark:text-neutral-300 flex items-center gap-1 cursor-pointer"
                        title="Edit advertiser details"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAdvertiser(adv)}
                        disabled={actionLoading}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 flex items-center gap-1 cursor-pointer transition-colors"
                        title="Delete this advertiser"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: CAMPAIGN CREATION & EDITING                             */}
      {/* ============================================================== */}
      {activeTab === 'create-campaign' && (
        <form onSubmit={handleSaveCampaign} className="space-y-6">
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-neutral-900">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingCampaignId ? 'Edit Campaign Parameters' : 'Create New Direct Campaign'}
                </h3>
                <p className="text-xs text-slate-500">Configure creative assets, placement targets, timeline, and pricing.</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('campaigns')}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs cursor-pointer"
                >
                  {actionLoading ? 'Saving...' : editingCampaignId ? 'Update Campaign' : 'Create Campaign'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Main Fields (Col 1 & 2) */}
              <div className="lg:col-span-2 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                    Campaign Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Q4 Cursor AI Masterclass Direct Banner"
                    value={formCampName}
                    onChange={(e) => setFormCampName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                  />
                </div>

                <fieldset>
                  <legend className="text-xs font-semibold text-slate-700 dark:text-neutral-300 mb-2">What are you promoting? *</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {([
                      { id: 'sponsor', title: 'Paid sponsor', hint: 'Someone paid you to show their product. Labelled “Sponsored”.' },
                      { id: 'affiliate', title: 'Affiliate link', hint: 'You earn a commission on sales. Labelled “Affiliate”.' },
                      { id: 'own', title: 'My own product', hint: 'Your course, service or post. Labelled “From CodeWithKakes”.' },
                    ] as Array<{ id: AdKind; title: string; hint: string }>).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        aria-pressed={formAdKind === k.id}
                        onClick={() => setFormAdKind(k.id)}
                        className={`text-left p-3 rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                          formAdKind === k.id
                            ? 'border-red-500 bg-red-50 dark:bg-red-950/30 ring-1 ring-red-500'
                            : 'border-slate-200 dark:border-neutral-800 hover:border-slate-300 dark:hover:border-neutral-700'
                        }`}
                      >
                        <span className="block text-sm font-semibold text-slate-900 dark:text-white">{k.title}</span>
                        <span className="block mt-0.5 text-xs leading-snug text-slate-500 dark:text-neutral-400">{k.hint}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className={formAdKind === 'sponsor' ? '' : 'hidden'}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                        Advertiser who paid *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAdvId(null);
                          setNewAdvName('');
                          setNewAdvContact('');
                          setNewAdvEmail('');
                          setNewAdvPhone('');
                          setNewAdvWebsite('');
                          setNewAdvNotes('');
                          setShowNewAdvModal(true);
                        }}
                        className="text-[11px] text-blue-600 dark:text-red-400 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Advertiser</span>
                      </button>
                    </div>
                    <select
                      value={formAdvertiserId}
                      onChange={(e) => setFormAdvertiserId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    >
                      <option value="">Choose advertiser…</option>
                      {advertisers.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.contact_name || a.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      Ad Format *
                    </label>
                    <select
                      value={formFormat}
                      onChange={(e) => setFormFormat(e.target.value as AdFormat)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    >
                      <option value="banner">Direct Banner Image</option>
                      <option value="carousel">Sponsored Product Carousel</option>
                      <option value="popup">Modal Announcement Popup</option>
                      <option value="sponsored_article">Sponsored Editorial Placement</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                    Destination URL (Where clicks redirect) *
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://example.com/special-offer"
                    value={formDestUrl}
                    onChange={(e) => setFormDestUrl(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      Headline (Optional overlay)
                    </label>
                    <input
                      type="text"
                      placeholder="Special Developer Discount"
                      value={formHeadline}
                      onChange={(e) => setFormHeadline(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      Call-to-Action Label
                    </label>
                    <input
                      type="text"
                      placeholder="Get Started"
                      value={formCtaLabel}
                      onChange={(e) => setFormCtaLabel(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                    Supporting Copy / Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Save 20% on team subscriptions with code KAKES20."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                  />
                </div>

                {/* Popup Settings if format === popup */}
                {formFormat === 'popup' && (
                  <div className="p-4 rounded-xl border border-blue-200 dark:border-neutral-800 bg-blue-50/50 dark:bg-neutral-900/40 space-y-3">
                    <span className="text-xs font-bold text-blue-900 dark:text-blue-300 block">
                      Modal Popup Controls (Frequency & Display Thresholds)
                    </span>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[11px] font-semibold block mb-1">Delay before appearance (seconds)</label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={formPopupDelay}
                          onChange={(e) => setFormPopupDelay(Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border bg-white dark:bg-black"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold block mb-1">Frequency cap (suppress for X hours)</label>
                        <input
                          type="number"
                          min={1}
                          max={720}
                          value={formPopupFrequencyHours}
                          onChange={(e) => setFormPopupFrequencyHours(Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border bg-white dark:bg-black"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar Settings (Col 3) */}
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                    Target Placement *
                  </label>
                  <select
                    value={formPlacement}
                    onChange={(e) => setFormPlacement(e.target.value as PlacementId)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                  >
                    <option value="homepage_top_banner">Homepage Top Banner (728x90)</option>
                    <option value="homepage_content_banner">Homepage Content Banner (970x90)</option>
                    <option value="homepage_sponsored_carousel">Homepage Sponsored Carousel</option>
                    <option value="article_top_banner">Article Top Banner (728x90)</option>
                    <option value="article_sidebar">Article Sidebar (300x250)</option>
                    <option value="article_in_content">Article In-Content (728x90)</option>
                    <option value="article_end_content">Article End of Content (728x90)</option>
                    <option value="category_top_banner">Category Top Banner</option>
                    <option value="global_popup">Pop-up while reading (once per visit)</option>
                    <option value="sticky_anchor">Sticky bottom bar (mobile &amp; desktop)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      Start Date *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={formStartAt}
                      onChange={(e) => setFormStartAt(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      End Date *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={formEndAt}
                      onChange={(e) => setFormEndAt(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                    Campaign Status *
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as CampaignStatus)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                  >
                    <option value="draft">Draft (Private)</option>
                    <option value="scheduled">Scheduled (Activates automatically on start date)</option>
                    <option value="active">Active (Serving now)</option>
                    <option value="paused">Paused (Temporarily suppressed)</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                {/* Creative Image Upload */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                      Ad Creative Image *
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-red-950/60 text-blue-700 dark:text-red-400 border border-blue-200 dark:border-red-900 rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-2xs">
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={handleUploadCreative}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <input
                    type="text"
                    placeholder="Creative Image URL or Cloudinary URL"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white mb-2"
                  />

                  {formImageUrl && (
                    <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-900 mb-2">
                      <img
                        src={formImageUrl}
                        alt="Creative Preview"
                        onError={(e) => handleAdImageError(e, formImageUrl)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                {/* Agreed Price & Billing */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-neutral-900">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      Agreed Price ($)
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 500"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                      Payment Status
                    </label>
                    <select
                      value={formPaymentStatus}
                      onChange={(e) => setFormPaymentStatus(e.target.value as 'unpaid' | 'paid')}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    >
                      <option value="unpaid">Unpaid / Invoiced</option>
                      <option value="paid">Confirmed Paid</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ============================================================== */}
      {/* TAB 5: DETAILED AD ANALYTICS                                   */}
      {/* ============================================================== */}
      {activeTab === 'analytics' && analyticsData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">30-Day Total Impressions</span>
              <p className="text-2xl font-bold mt-1 text-slate-900 dark:text-white tabular-nums">
                {analyticsData.total_impressions.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-cyan-600 uppercase">30-Day Total Clicks</span>
              <p className="text-2xl font-bold mt-1 text-cyan-600 tabular-nums">
                {analyticsData.total_clicks.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black">
              <span className="text-[11px] font-semibold text-purple-600 uppercase">Click-Through Rate (CTR)</span>
              <p className="text-2xl font-bold mt-1 text-purple-600 tabular-nums">
                {analyticsData.ctr}%
              </p>
            </div>
          </div>

          {/* Breakdown by Placement */}
          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Performance by Ad Placement</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-neutral-900/60 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Placement ID</th>
                    <th className="py-2.5 px-4 font-semibold">Impressions</th>
                    <th className="py-2.5 px-4 font-semibold">Clicks</th>
                    <th className="py-2.5 px-4 font-semibold">CTR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {Object.keys(analyticsData.events_by_placement).map((place) => {
                    const row = analyticsData.events_by_placement[place];
                    return (
                      <tr key={place}>
                        <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-white">{place}</td>
                        <td className="py-3 px-4 tabular-nums">{row.impressions.toLocaleString()}</td>
                        <td className="py-3 px-4 tabular-nums">{row.clicks.toLocaleString()}</td>
                        <td className="py-3 px-4 tabular-nums font-bold text-blue-600 dark:text-red-400">{row.ctr.toFixed(2)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 6: CLOUDINARY ASSETS & SAFE CLEANUP                        */}
      {/* ============================================================== */}
      {activeTab === 'assets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 p-4 rounded-xl shadow-xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Cloudinary Ad Asset Registry & Safe Cleanup</h3>
              <p className="text-xs text-slate-500">Tracked ad creatives. Safe deletion verified against article and campaign references.</p>
            </div>
            <button
              type="button"
              onClick={handleRunCleanup}
              disabled={actionLoading}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${actionLoading ? 'animate-spin' : ''}`} />
              <span>Run Automated Cleanup</span>
            </button>
          </div>

          <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-neutral-900/60 text-slate-500 border-b border-slate-100 dark:border-neutral-900">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Asset ID & Public ID</th>
                    <th className="py-3 px-4 font-semibold">Associated Campaign</th>
                    <th className="py-3 px-4 font-semibold">Exclusivity & References</th>
                    <th className="py-3 px-4 font-semibold">Cleanup Status</th>
                    <th className="py-3 px-4 font-semibold">Scheduled Deletion</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {assets.map((ast: any) => (
                    <tr key={ast.id} className="hover:bg-slate-50/50 dark:hover:bg-neutral-900/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <img
                            src={ast.secure_url}
                            alt=""
                            onError={(e) => handleAdImageError(e, ast.secure_url)}
                            className="w-9 h-9 object-cover rounded bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0 max-w-xs">
                            <span className="font-mono text-xs text-slate-900 dark:text-white truncate block">
                              {ast.cloudinary_public_id}
                            </span>
                            <span className="text-[10px] text-slate-400">{ast.format} · {ast.width}x{ast.height}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-700 dark:text-neutral-300 font-medium">
                        {ast.campaign_name || ast.campaign_id}
                      </td>

                      <td className="py-3 px-4">
                        {ast.is_referenced_elsewhere ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded font-semibold" title={ast.references?.join('; ')}>
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            <span>Referenced in content</span>
                          </span>
                        ) : ast.is_exclusive ? (
                          <span className="text-[10px] text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded font-semibold">
                            Exclusively Ad Owned
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500">Shared asset</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            ast.cleanup_status === 'deleted'
                              ? 'bg-slate-100 text-slate-500'
                              : ast.cleanup_status === 'scheduled'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : ast.cleanup_status === 'failed'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ast.cleanup_status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        {ast.scheduled_deletion_at ? ast.scheduled_deletion_at.split('T')[0] : '—'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {ast.cleanup_status !== 'deleted' && (
                          <button
                            type="button"
                            onClick={() => handleManualDeleteAsset(ast)}
                            className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Delete Now
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 7: SETTINGS & GLOBAL CONTROLS                              */}
      {/* ============================================================== */}
      {activeTab === 'settings' && settings && (
        <div className="bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 rounded-xl p-6 shadow-xs space-y-6 max-w-3xl">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Advertising System Configuration</h3>
            <p className="text-xs text-slate-500">Global kill-switch, placement toggles, grace periods, and cleanup retries.</p>
          </div>

          <div className="space-y-4 pt-2">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-slate-900 dark:text-white block">Global Advertising Master Switch</span>
                <span className="text-xs text-slate-500">When disabled, zero ads are served publicly across all pages.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.ads_enabled_globally}
                onChange={async (e) => {
                  const updated = await api.updateAdsSettings({ ads_enabled_globally: e.target.checked }, token);
                  setSettings(updated);
                  setFeedback({ type: 'success', message: 'Global ads switch updated.' });
                }}
                className="w-5 h-5 rounded text-blue-600"
              />
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-neutral-900 flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-slate-900 dark:text-white block">Default Expired Grace Period</span>
                <span className="text-xs text-slate-500">Days to retain creative assets in Cloudinary after campaign end date.</span>
              </div>
              <span className="font-mono text-xs font-bold text-slate-800 dark:text-neutral-200">
                {settings.default_grace_period_days} Days
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Advertiser Modal (Create / Edit) */}
      {showNewAdvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingAdvId ? 'Edit Advertiser' : 'Register Direct Advertiser'}
            </h3>
            <form onSubmit={handleSaveAdvertiser} className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Business Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acme Tech Solutions"
                  value={newAdvName}
                  onChange={(e) => setNewAdvName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border bg-slate-50 dark:bg-neutral-900 border-slate-200 dark:border-neutral-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Contact Person (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Sarah Jenkins"
                  value={newAdvContact}
                  onChange={(e) => setNewAdvContact(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border bg-slate-50 dark:bg-neutral-900 border-slate-200 dark:border-neutral-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Billing Email (Optional)</label>
                <input
                  type="email"
                  placeholder="e.g. ads@company.com"
                  value={newAdvEmail}
                  onChange={(e) => setNewAdvEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border bg-slate-50 dark:bg-neutral-900 border-slate-200 dark:border-neutral-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Website URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://company.com"
                  value={newAdvWebsite}
                  onChange={(e) => setNewAdvWebsite(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border bg-slate-50 dark:bg-neutral-900 border-slate-200 dark:border-neutral-800"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewAdvModal(false);
                    setEditingAdvId(null);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs"
                >
                  {actionLoading ? 'Saving...' : editingAdvId ? 'Update Advertiser' : 'Save Advertiser'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
