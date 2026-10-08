import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Type,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Youtube,
  Code,
  Quote,
  List,
  ListOrdered,
  Bold,
  Italic,
  Link as LinkIcon,
  Upload,
  Sparkles,
  Eye,
  Edit3,
  Copy,
  ExternalLink,
} from 'lucide-react';
import {
  ContentBlock,
  ContentBlockType,
  ParagraphBlockData,
  HeadingBlockData,
  ImageBlockData,
  YoutubeBlockData,
  CodeBlockData,
  QuoteBlockData,
  ListBlockData,
} from '../../types/blog';
import {
  createDefaultBlock,
  extractYoutubeId,
  generateBlockId,
} from '../../utils/contentBlocks';
import { ArticleBlocksRenderer } from './ArticleBlocksRenderer';
import {
  uploadToCloudinary,
  isCloudinaryUrl,
  CloudinaryConfig,
} from '../../services/cloudinary';

interface BlockEditorProps {
  blocks: ContentBlock[];
  onChange: (blocks: ContentBlock[]) => void;
  token?: string;
  sampleMedia?: { name: string; url: string }[];
}

export const BlockEditor: React.FC<BlockEditorProps> = ({
  blocks,
  onChange,
  token,
  sampleMedia = [],
}) => {
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [uploadingBlockId, setUploadingBlockId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Update a single block
  const updateBlock = (id: string, updater: (block: ContentBlock) => ContentBlock) => {
    onChange(blocks.map((b) => (b.id === id ? updater(b) : b)));
  };

  // Insert block at index
  const insertBlockAt = (index: number, type: ContentBlockType) => {
    const newBlock = createDefaultBlock(type);
    const newBlocks = [...blocks];
    newBlocks.splice(index, 0, newBlock);
    onChange(newBlocks);
  };

  // Append block at end
  const appendBlock = (type: ContentBlockType) => {
    onChange([...blocks, createDefaultBlock(type)]);
  };

  // Remove block
  const removeBlock = (id: string) => {
    if (blocks.length <= 1) {
      // Reset to empty paragraph
      onChange([createDefaultBlock('paragraph')]);
      return;
    }
    onChange(blocks.filter((b) => b.id !== id));
  };

  // Move block up/down
  const moveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) return;
    const newBlocks = [...blocks];
    const [moved] = newBlocks.splice(index, 1);
    newBlocks.splice(targetIndex, 0, moved);
    onChange(newBlocks);
  };

  // Duplicate block
  const duplicateBlock = (block: ContentBlock, index: number) => {
    const duplicated = { ...block, id: generateBlockId() };
    const newBlocks = [...blocks];
    newBlocks.splice(index + 1, 0, duplicated);
    onChange(newBlocks);
  };

  // Inline formatting injector helper
  const applyInlineFormatting = (
    blockId: string,
    prefix: string,
    suffix = ''
  ) => {
    updateBlock(blockId, (b) => {
      if (b.type === 'paragraph' || b.type === 'quote' || b.type === 'heading') {
        const currentText = b.text || '';
        return {
          ...b,
          text: currentText ? `${currentText} ${prefix}highlighted text${suffix}` : `${prefix}text${suffix}`,
        };
      }
      return b;
    });
  };

  // Cloudinary image uploader for Image block
  const handleBlockImageUpload = async (
    blockId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingBlockId(blockId);
    setUploadError(null);

    try {
      const res = await uploadToCloudinary(file, token);
      updateBlock(blockId, (b) => ({
        ...b,
        url: res.secure_url,
        alt: (b as ImageBlockData).alt || file.name.replace(/\.[^/.]+$/, ''),
      }));
    } catch (err: any) {
      setUploadError(
        err.message || 'Cloudinary upload failed. Please verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in project Secrets.'
      );
    } finally {
      setUploadingBlockId(null);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 w-full">
      {/* Editor & Preview Mode Switcher */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-neutral-900">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'edit'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Block Editor ({blocks.length} blocks)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Live Article Preview</span>
          </button>
        </div>

        {/* Global Block Inserter Shortcuts */}
        <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-500">
          <span>Quick add:</span>
          <button
            type="button"
            onClick={() => appendBlock('paragraph')}
            className="px-2 py-1 rounded bg-slate-100 dark:bg-neutral-900 hover:bg-blue-50 hover:text-blue-600 transition-colors"
          >
            + Text
          </button>
          <button
            type="button"
            onClick={() => appendBlock('heading')}
            className="px-2 py-1 rounded bg-slate-100 dark:bg-neutral-900 hover:bg-blue-50 hover:text-blue-600 transition-colors"
          >
            + Heading
          </button>
          <button
            type="button"
            onClick={() => appendBlock('image')}
            className="px-2 py-1 rounded bg-slate-100 dark:bg-neutral-900 hover:bg-blue-50 hover:text-blue-600 transition-colors"
          >
            + Image
          </button>
          <button
            type="button"
            onClick={() => appendBlock('youtube')}
            className="px-2 py-1 rounded bg-slate-100 dark:bg-neutral-900 hover:bg-blue-50 hover:text-blue-600 transition-colors"
          >
            + YouTube
          </button>
          <button
            type="button"
            onClick={() => appendBlock('code')}
            className="px-2 py-1 rounded bg-slate-100 dark:bg-neutral-900 hover:bg-blue-50 hover:text-blue-600 transition-colors"
          >
            + Code
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-slate-400 hover:text-slate-700 font-bold ml-2"
          >
            ×
          </button>
        </div>
      )}

      {/* PREVIEW TAB */}
      {activeTab === 'preview' && (
        <div className="p-5 sm:p-7 rounded-xl bg-white dark:bg-black border border-slate-200 dark:border-neutral-900 shadow-2xs">
          <div className="pb-3 mb-4 border-b border-slate-100 dark:border-neutral-900 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Reader View Simulation
            </span>
            <span className="text-[11px] text-slate-400">
              Matches public article layout & typography
            </span>
          </div>
          <ArticleBlocksRenderer blocks={blocks} />
        </div>
      )}

      {/* EDIT TAB */}
      {activeTab === 'edit' && (
        <div className="space-y-4">
          {blocks.map((block, index) => {
            return (
              <div
                key={block.id}
                className="group relative rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black/90 shadow-2xs transition-all hover:border-blue-400/80 dark:hover:border-red-700/60 p-4"
              >
                {/* Block Header & Action Controls */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-neutral-900/80 text-xs">
                  {/* Left: Block Type Indicator */}
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-blue-50 dark:bg-red-950/60 text-blue-600 dark:text-red-400 flex items-center justify-center font-bold text-[10px]">
                      {index + 1}
                    </span>

                    <span className="font-semibold text-slate-800 dark:text-neutral-200 capitalize">
                      {block.type === 'youtube' ? 'YouTube Video' : block.type}
                    </span>

                    {/* Block Specific Controls */}
                    {block.type === 'heading' && (
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-neutral-900 p-0.5 rounded-md">
                        {([1, 2, 3] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              updateBlock(block.id, (b) => ({
                                ...b,
                                level: lvl,
                              }))
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              (block as HeadingBlockData).level === lvl
                                ? 'bg-white dark:bg-black text-blue-600 shadow-2xs'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            H{lvl}
                          </button>
                        ))}
                      </div>
                    )}

                    {block.type === 'list' && (
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-neutral-900 p-0.5 rounded-md">
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              ordered: false,
                            }))
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                            !(block as ListBlockData).ordered
                              ? 'bg-white dark:bg-black text-blue-600 shadow-2xs'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <List className="w-3 h-3" /> Bullet
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              ordered: true,
                            }))
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                            (block as ListBlockData).ordered
                              ? 'bg-white dark:bg-black text-blue-600 shadow-2xs'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <ListOrdered className="w-3 h-3" /> Numbered
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right: Actions (Move, Duplicate, Delete) */}
                  <div className="flex items-center gap-1">
                    {/* Inline Formatting buttons for text blocks */}
                    {(block.type === 'paragraph' || block.type === 'quote' || block.type === 'heading') && (
                      <div className="hidden sm:flex items-center gap-1 mr-2 pr-2 border-r border-slate-200 dark:border-neutral-900">
                        <button
                          type="button"
                          onClick={() => applyInlineFormatting(block.id, '**', '**')}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Bold (**text**)"
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => applyInlineFormatting(block.id, '*', '*')}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Italic (*text*)"
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => applyInlineFormatting(block.id, '[Link text](https://example.com)')}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Add Link [text](url)"
                        >
                          <LinkIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => applyInlineFormatting(block.id, '`', '`')}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Inline Code (`code`)"
                        >
                          <Code className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveBlock(index, 'up')}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move up"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={index === blocks.length - 1}
                      onClick={() => moveBlock(index, 'down')}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move down"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => duplicateBlock(block, index)}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 cursor-pointer"
                      title="Duplicate block"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                      title="Delete block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* BLOCK CONTENT RENDERERS BY TYPE */}

                {/* 1. Paragraph */}
                {block.type === 'paragraph' && (
                  <div>
                    <textarea
                      rows={3}
                      value={(block as ParagraphBlockData).text}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          text: e.target.value,
                        }))
                      }
                      placeholder="Write your article paragraph... (supports **bold**, *italic*, [links](url), `inline code`)"
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-neutral-900/60 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                )}

                {/* 2. Heading */}
                {block.type === 'heading' && (
                  <div>
                    <input
                      type="text"
                      value={(block as HeadingBlockData).text}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          text: e.target.value,
                        }))
                      }
                      placeholder={`Section Heading Level ${(block as HeadingBlockData).level}...`}
                      className="w-full px-3 py-2 text-sm font-bold rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-neutral-900/60 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                )}

                {/* 3. Image Block */}
                {block.type === 'image' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-8 space-y-2">
                        {/* URL input + Cloudinary Upload */}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={(block as ImageBlockData).url}
                            onChange={(e) =>
                              updateBlock(block.id, (b) => ({
                                ...b,
                                url: e.target.value,
                              }))
                            }
                            placeholder="https://res.cloudinary.com/... or image URL"
                            className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                          />

                          {/* Direct upload */}
                          <label className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-red-950/60/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-red-900 rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-2xs">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingBlockId === block.id ? 'Uploading...' : 'Upload'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingBlockId === block.id}
                              onChange={(e) => handleBlockImageUpload(block.id, e)}
                              className="hidden"
                            />
                          </label>
                        </div>

                        {/* Alt Text */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                            Alt Text (Required for accessibility & SEO) *
                          </label>
                          <input
                            type="text"
                            value={(block as ImageBlockData).alt}
                            onChange={(e) =>
                              updateBlock(block.id, (b) => ({
                                ...b,
                                alt: e.target.value,
                              }))
                            }
                            placeholder="Descriptive explanation of the image..."
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                          />
                        </div>

                        {/* Optional Caption */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                            Caption (Optional)
                          </label>
                          <input
                            type="text"
                            value={(block as ImageBlockData).caption || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) => ({
                                ...b,
                                caption: e.target.value,
                              }))
                            }
                            placeholder="e.g. Figure 1: Architecture diagram of the pipeline."
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Image Preview Box */}
                      <div className="md:col-span-4">
                        <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 flex items-center justify-center relative">
                          {(block as ImageBlockData).url ? (
                            <img
                              src={(block as ImageBlockData).url}
                              alt={(block as ImageBlockData).alt || 'Preview'}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="text-center p-3 text-slate-400 text-xs">
                              <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-50" />
                              <span>No image set</span>
                            </div>
                          )}
                          {isCloudinaryUrl((block as ImageBlockData).url) && (
                            <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-bold">
                              Cloudinary
                            </span>
                          )}
                        </div>

                        {sampleMedia.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            <span className="text-[10px] text-slate-400">Samples:</span>
                            {sampleMedia.slice(0, 3).map((sm) => (
                              <button
                                key={sm.url}
                                type="button"
                                onClick={() =>
                                  updateBlock(block.id, (b) => ({
                                    ...b,
                                    url: sm.url,
                                    alt: sm.name,
                                  }))
                                }
                                className="text-[10px] text-blue-600 dark:text-red-400 hover:underline cursor-pointer"
                              >
                                {sm.name.split(' ')[0]}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. YouTube Video Block */}
                {block.type === 'youtube' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-7 space-y-2">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block mb-1">
                            YouTube Video URL or Video ID *
                          </label>
                          <input
                            type="text"
                            value={(block as YoutubeBlockData).url}
                            onChange={(e) => {
                              const urlVal = e.target.value;
                              const extracted = extractYoutubeId(urlVal);
                              updateBlock(block.id, (b) => ({
                                ...b,
                                url: urlVal,
                                videoId: extracted || '',
                              }));
                            }}
                            placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                            Video Title / Caption (displayed above video)
                          </label>
                          <input
                            type="text"
                            value={(block as YoutubeBlockData).caption || ''}
                            onChange={(e) =>
                              updateBlock(block.id, (b) => ({
                                ...b,
                                caption: e.target.value,
                              }))
                            }
                            placeholder="e.g. Watch the complete step-by-step tutorial walkthrough."
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
                          <Youtube className="w-4 h-4 text-red-600 shrink-0" />
                          <span>Automatically embeds responsive 16:9 YouTube video player</span>
                        </div>
                      </div>

                      {/* YouTube Player Preview */}
                      <div className="md:col-span-5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-neutral-300 truncate">
                          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] uppercase font-bold shrink-0">
                            Video
                          </span>
                          <span className="truncate">
                            {(block as YoutubeBlockData).caption?.trim() || 'Video Walkthrough Preview'}
                          </span>
                        </div>
                        <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-200 dark:border-neutral-900 flex items-center justify-center">
                          {(block as YoutubeBlockData).videoId ? (
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${(block as YoutubeBlockData).videoId}`}
                              title="Video Preview"
                              className="w-full h-full"
                              allowFullScreen
                            />
                          ) : (
                            <div className="text-center p-3 text-slate-500 text-xs">
                              <Youtube className="w-7 h-7 mx-auto mb-1 text-red-600 opacity-60" />
                              <span>Paste a YouTube link to preview</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. Code Block */}
                {block.type === 'code' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400">
                        Language
                      </label>
                      <select
                        value={(block as CodeBlockData).language}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            language: e.target.value,
                          }))
                        }
                        className="px-2.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                      >
                        <option value="typescript">TypeScript</option>
                        <option value="javascript">JavaScript</option>
                        <option value="python">Python</option>
                        <option value="bash">Bash / Shell</option>
                        <option value="json">JSON</option>
                        <option value="sql">SQL</option>
                        <option value="html">HTML</option>
                        <option value="css">CSS</option>
                        <option value="rust">Rust</option>
                        <option value="go">Go</option>
                      </select>
                    </div>

                    <textarea
                      rows={6}
                      value={(block as CodeBlockData).code}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          code: e.target.value,
                        }))
                      }
                      placeholder="// Enter your source code here..."
                      className="w-full px-3 py-2 text-xs font-mono leading-relaxed rounded-lg border border-slate-800 bg-slate-950 text-emerald-400 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                )}

                {/* 6. Quote Block */}
                {block.type === 'quote' && (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={(block as QuoteBlockData).text}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          text: e.target.value,
                        }))
                      }
                      placeholder="Enter notable quote or key takeaway statement..."
                      className="w-full px-3 py-2 text-xs sm:text-sm italic rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-neutral-900/60 text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={(block as QuoteBlockData).author || ''}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          author: e.target.value,
                        }))
                      }
                      placeholder="Attribution / Author (Optional, e.g. Martin Fowler)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                    />
                  </div>
                )}

                {/* 7. List Block */}
                {block.type === 'list' && (
                  <div className="space-y-2">
                    {(block as ListBlockData).items.map((item, itemIdx) => (
                      <div key={itemIdx} className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-400 shrink-0 w-5 text-right">
                          {(block as ListBlockData).ordered ? `${itemIdx + 1}.` : '•'}
                        </span>
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => {
                            const newItems = [...(block as ListBlockData).items];
                            newItems[itemIdx] = e.target.value;
                            updateBlock(block.id, (b) => ({
                              ...b,
                              items: newItems,
                            }));
                          }}
                          placeholder={`List item ${itemIdx + 1}...`}
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const newItems = (block as ListBlockData).items.filter(
                              (_, i) => i !== itemIdx
                            );
                            updateBlock(block.id, (b) => ({
                              ...b,
                              items: newItems.length > 0 ? newItems : [''],
                            }));
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        updateBlock(block.id, (b) => ({
                          ...b,
                          items: [...(b as ListBlockData).items, ''],
                        }));
                      }}
                      className="mt-1 text-xs text-blue-600 dark:text-red-400 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add item
                    </button>
                  </div>
                )}

                {/* In-between Inserter Line on Hover */}
                <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-1 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 shadow-md rounded-full px-2 py-0.5 text-[10px] font-semibold">
                    <span className="text-slate-400 mr-0.5">Insert:</span>
                    <button
                      type="button"
                      onClick={() => insertBlockAt(index + 1, 'paragraph')}
                      className="px-1.5 py-0.5 hover:text-blue-600 rounded"
                    >
                      Text
                    </button>
                    <button
                      type="button"
                      onClick={() => insertBlockAt(index + 1, 'heading')}
                      className="px-1.5 py-0.5 hover:text-blue-600 rounded"
                    >
                      Heading
                    </button>
                    <button
                      type="button"
                      onClick={() => insertBlockAt(index + 1, 'image')}
                      className="px-1.5 py-0.5 hover:text-blue-600 rounded"
                    >
                      Image
                    </button>
                    <button
                      type="button"
                      onClick={() => insertBlockAt(index + 1, 'youtube')}
                      className="px-1.5 py-0.5 hover:text-blue-600 rounded"
                    >
                      YouTube
                    </button>
                    <button
                      type="button"
                      onClick={() => insertBlockAt(index + 1, 'code')}
                      className="px-1.5 py-0.5 hover:text-blue-600 rounded"
                    >
                      Code
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Bottom Add Block Control Panel */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-black/30">
            <span className="text-xs font-bold text-slate-500 mr-2">Add Content Block:</span>
            <button
              type="button"
              onClick={() => appendBlock('paragraph')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <Type className="w-3.5 h-3.5" />
              <span>Paragraph</span>
            </button>

            <button
              type="button"
              onClick={() => appendBlock('heading')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <Heading2 className="w-3.5 h-3.5" />
              <span>Heading</span>
            </button>

            <button
              type="button"
              onClick={() => appendBlock('image')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>Image</span>
            </button>

            <button
              type="button"
              onClick={() => appendBlock('youtube')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <Youtube className="w-3.5 h-3.5 text-red-600" />
              <span>YouTube Video</span>
            </button>

            <button
              type="button"
              onClick={() => appendBlock('code')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <Code className="w-3.5 h-3.5" />
              <span>Code Block</span>
            </button>

            <button
              type="button"
              onClick={() => appendBlock('quote')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <Quote className="w-3.5 h-3.5" />
              <span>Quote</span>
            </button>

            <button
              type="button"
              onClick={() => appendBlock('list')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 text-xs font-semibold hover:border-blue-500 hover:text-blue-600 transition-colors shadow-2xs cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
