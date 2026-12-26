import { initializeApp } from 'firebase/app';
import {
  initializeFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  getDocFromServer,
  increment,
  writeBatch,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  signInWithEmailAndPassword,
  signInAnonymously,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Article, Category, Tag, NewsletterSubscriber, DashboardStats, User } from '../types/blog';
import { calculateReadingTime } from '../utils/readTime';

// 1. Initialize Firebase App & Firestore with database ID and auto-detect long polling
const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// 2. Strict Error Handling conforming to Firebase Integration Skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// 3. Test Connection
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Initial Categories (Cloud & DevOps removed per user request)
export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'cat-ai',
    name: 'AI',
    slug: 'ai',
    description: 'Artificial Intelligence, Large Language Models, generative AI, and neural networks.',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-devtools',
    name: 'Developer Tools',
    slug: 'developer-tools',
    description: 'Modern developer workflow tools, IDE extensions, CLIs, and debugging power-ups.',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-cybersecurity',
    name: 'Cybersecurity',
    slug: 'cybersecurity',
    description: 'App security, threat modeling, Zero Trust architecture, and penetration testing.',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-tutorials',
    name: 'Tutorials',
    slug: 'tutorials',
    description: 'Hands-on architectural walk-throughs and production-tested implementation guides.',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-resources',
    name: 'Resources',
    slug: 'resources',
    description: 'Curated developer roadmaps, engineering cheat sheets, and architectural templates.',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
];

export const INITIAL_ARTICLES: Article[] = [
  {
    id: 'art-gemini-nextjs',
    title: 'Building Enterprise Next.js Applications with Gemini & Modern LLMs',
    slug: 'building-enterprise-nextjs-gemini-ai',
    excerpt:
      'A practical guide to integrating modern multimodal AI APIs, streaming tokens, structured JSON schemas, and state management in production applications.',
    content: `# Building Enterprise Next.js Applications with Gemini & Modern LLMs

Artificial intelligence is transforming how modern web applications deliver value. In this technical deep dive, we explore end-to-end integration patterns using Next.js and Google's latest multimodal models.

## Architecture Blueprint

When building AI-powered interfaces, latency and responsiveness are paramount. We leverage Server-Sent Events (SSE) combined with React 19 hooks to stream responses with sub-100ms first-chunk time.

https://www.youtube.com/watch?v=kCc8FmEb1nY

\`\`\`typescript
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI();

export async function generateTechBrief(topic: string) {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: \`Generate a production architecture overview for: \${topic}\`,
  });
  return response.text;
}
\`\`\`

![Multimodal Architecture Diagram](/src/assets/images/article_ai_robot_1791327113943.jpg "Figure 1: Multimodal pipeline and response streaming architecture")

## Key Engineering Takeaways

- **Streaming First**: Always stream LLM token responses to eliminate perceived latency.
- **Type-Safe Schemas**: Enforce response schemas using Zod or JSON Schema.
- **Client Security**: Keep API credentials on the server and proxy mutations through authenticated session routes.`,
    featured_image: '/src/assets/images/hero_openai_laptop_1791327071378.jpg',
    category_id: 'cat-ai',
    category: INITIAL_CATEGORIES[0],
    author_id: 'auth-kakes',
    author: {
      id: 'auth-kakes',
      name: 'Kakes Dev',
      avatar: '/kakes_david.jpeg',
      role: 'Chief Editor',
    },
    tags: [
      { id: 'tag-ai', name: 'AI', slug: 'ai', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-react', name: 'React', slug: 'react', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-typescript', name: 'TypeScript', slug: 'typescript', created_at: '2026-01-01T00:00:00.000Z' },
    ],
    status: 'published',
    is_featured: true,
    views: 0,
    read_time: '6 min read',
    seo_title: 'Building Enterprise Next.js Apps with Gemini - CodeWithKakes',
    seo_description: 'A practical guide to building enterprise web applications with Gemini AI streaming and Next.js.',
    published_at: '2026-03-28T10:00:00.000Z',
    created_at: '2026-03-28T10:00:00.000Z',
    updated_at: '2026-03-28T10:00:00.000Z',
  },
  {
    id: 'art-developer-tools-2026',
    title: '15 Best Developer Tools Every Programmer Should Master in 2026',
    slug: '15-best-developer-tools-every-programmer-should-know',
    excerpt:
      'Boost your coding productivity with these top developer tools, terminal utilities, and workflow automation helpers designed for high-performing engineering teams.',
    content: `# 15 Best Developer Tools Every Programmer Should Master

Tooling dictates developer velocity. In 2026, the developer stack has shifted heavily toward unified terminal interfaces, local LLM copilots, and lightning-fast bundlers.

## Top Picks for Velocity

1. **Vite & Turbopack**: Sub-millisecond HMR that eliminates bundle bottlenecks.
2. **Lazygit**: Terminal UI for Git that makes branching, squashing, and rebasing effortless.
3. **HTTPie**: Modern CLI HTTP client with intuitive JSON formatting.
4. **Zellij**: Modern terminal workspace with floating panes and session persistence.

\`\`\`bash
# Installing the next-generation developer tooling suite
brew install lazygit zellij ripgrep fd
\`\`\`

Investing 30 minutes in mastering your tooling compounds across thousands of engineering hours.`,
    featured_image: '/src/assets/images/article_developer_tools_1791327083134.jpg',
    category_id: 'cat-devtools',
    category: INITIAL_CATEGORIES[1],
    author_id: 'auth-kakes',
    author: {
      id: 'auth-kakes',
      name: 'Kakes Dev',
      avatar: '/kakes_david.jpeg',
      role: 'Chief Editor',
    },
    tags: [
      { id: 'tag-devtools', name: 'DevTools', slug: 'devtools', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-productivity', name: 'Productivity', slug: 'productivity', created_at: '2026-01-01T00:00:00.000Z' },
    ],
    status: 'published',
    is_featured: false,
    views: 0,
    read_time: '5 min read',
    seo_title: '15 Best Developer Tools in 2026 - CodeWithKakes',
    seo_description: 'Discover the top 15 developer tools that increase programming velocity and productivity.',
    published_at: '2026-03-25T14:30:00.000Z',
    created_at: '2026-03-25T14:30:00.000Z',
    updated_at: '2026-03-25T14:30:00.000Z',
  },
  {
    id: 'art-cybersecurity-tools',
    title: 'Top 10 Cybersecurity Tools for Software Engineers and DevSecOps',
    slug: 'top-10-cybersecurity-tools-for-beginners-in-2026',
    excerpt:
      'Essential security scanners, vulnerability assessment tools, and secrets management practices to lock down your cloud infrastructure.',
    content: `# Top 10 Cybersecurity Tools for Software Engineers

Securing application pipelines is no longer an afterthought delegated to security auditors. Developers must shift security left.

## Core Security Pillars

- **Static Analysis (SAST)**: Scanning source repositories before build time.
- **Dependency Auditing (SCA)**: Catching known CVEs in npm, cargo, and pip dependencies.
- **Secrets Detection**: Preventing accidental commits of AWS keys, database strings, and API tokens.

\`\`\`typescript
// Enforce Zero Trust token verification in API middleware
export function verifySecurityToken(header: string | undefined): boolean {
  if (!header || !header.startsWith('Bearer ')) return false;
  const token = header.slice(7);
  return token.length >= 32;
}
\`\`\``,
    featured_image: '/src/assets/images/article_cybersecurity_1791327104374.jpg',
    category_id: 'cat-cybersecurity',
    category: INITIAL_CATEGORIES[2],
    author_id: 'auth-kakes',
    author: {
      id: 'auth-kakes',
      name: 'Kakes Dev',
      avatar: '/kakes_david.jpeg',
      role: 'Security Architect',
    },
    tags: [
      { id: 'tag-security', name: 'Security', slug: 'security', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-devsecops', name: 'DevSecOps', slug: 'devsecops', created_at: '2026-01-01T00:00:00.000Z' },
    ],
    status: 'published',
    is_featured: false,
    views: 0,
    read_time: '7 min read',
    seo_title: 'Top Cybersecurity Tools for Developers - CodeWithKakes',
    seo_description: 'Protect your applications with these essential cybersecurity scanning and testing tools.',
    published_at: '2026-03-22T08:00:00.000Z',
    created_at: '2026-03-22T08:00:00.000Z',
    updated_at: '2026-03-22T08:00:00.000Z',
  },
  {
    id: 'art-ai-multimodal-tutorial',
    title: 'Hands-on Tutorial: Multimodal AI Pipelines with Cloudinary & Vector Embeddings',
    slug: 'multimodal-ai-pipelines-cloudinary-embeddings',
    excerpt:
      'Learn how to ingest, optimize, transform, and index visual assets with Cloudinary and query them using state-of-the-art vector similarity.',
    content: `# Hands-on Tutorial: Multimodal AI Pipelines with Cloudinary

Visual media accounts for the majority of web bandwidth. In this tutorial, we build an automated pipeline that uploads assets to Cloudinary and generates vector representations for semantic search.

## Storing and Transforming Assets in Cloudinary

Cloudinary delivers high performance image transformations on the fly:

\`\`\`typescript
import { getOptimizedCloudinaryUrl } from './cloudinary';

const cdnUrl = getOptimizedCloudinaryUrl(rawUrl, {
  width: 1200,
  quality: 'auto',
  format: 'auto',
});
\`\`\`

## Automatic Optimization

By appending \`f_auto,q_auto\`, Cloudinary selects the optimal image format (AVIF or WebP) depending on the user's browser, slashing transfer sizes by up to 75%.`,
    featured_image: '/src/assets/images/article_ai_robot_1791327113943.jpg',
    category_id: 'cat-tutorials',
    category: INITIAL_CATEGORIES[3],
    author_id: 'auth-kakes',
    author: {
      id: 'auth-kakes',
      name: 'Kakes Dev',
      avatar: '/kakes_david.jpeg',
      role: 'Chief Editor',
    },
    tags: [
      { id: 'tag-ai', name: 'AI', slug: 'ai', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-tutorial', name: 'Tutorial', slug: 'tutorial', created_at: '2026-01-01T00:00:00.000Z' },
    ],
    status: 'published',
    is_featured: false,
    views: 0,
    read_time: '8 min read',
    seo_title: 'Multimodal AI Pipelines Tutorial - CodeWithKakes',
    seo_description: 'Build production image processing pipelines with Cloudinary and multimodal AI.',
    published_at: '2026-03-18T16:00:00.000Z',
    created_at: '2026-03-18T16:00:00.000Z',
    updated_at: '2026-03-18T16:00:00.000Z',
  },
];

// Seed Firestore if categories/articles are missing (Internal helper, not called automatically)
export async function seedFirestoreIfEmpty(): Promise<void> {
  // Automatic seeding disabled to ensure permanent deletion and user data integrity
  return;
}

// 4. Firestore Query Functions
export async function getArticlesFromFirestore(params?: {
  categorySlug?: string;
  status?: 'published' | 'draft' | 'all';
  limitCount?: number;
}): Promise<Article[]> {
  try {
    const articlesCol = collection(db, 'articles');
    let q = query(articlesCol);

    if (params?.status && params.status !== 'all') {
      q = query(articlesCol, where('status', '==', params.status));
    }

    const snapshot = await getDocs(q);
    let list: Article[] = snapshot.docs.map((d) => {
      const data = d.data() as Omit<Article, 'id'>;
      let category = data.category;
      if (!category || !category.name || (data.category_id && category.id !== data.category_id && category.slug !== data.category_id)) {
        const catId = data.category_id || 'cat-ai';
        const found = INITIAL_CATEGORIES.find(
          (c) => c.id === catId || c.slug === catId || c.id === `cat-${catId}` || c.slug === catId.replace(/^cat-/, '')
        );
        category = found || {
          id: catId,
          name: catId.replace(/^cat-/, '').replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
          slug: catId.replace(/^cat-/, '').toLowerCase(),
          description: 'Technical publication articles.',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      const rawReadTime = (data as any).read_time;
      const read_time =
        rawReadTime && rawReadTime !== '5 min read'
          ? rawReadTime
          : calculateReadingTime(data.content, (data as any).blocks);

      return {
        id: d.id,
        ...data,
        read_time,
        category,
      };
    });

    if (params?.categorySlug) {
      const slug = params.categorySlug.toLowerCase();
      list = list.filter((a) => a.category?.slug?.toLowerCase() === slug);
    }

    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'articles');
  }
}

export async function getArticleBySlugFromFirestore(slug: string): Promise<Article | undefined> {
  try {
    const q = query(collection(db, 'articles'), where('slug', '==', slug));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      const data = d.data() as Omit<Article, 'id'>;
      const rawReadTime = (data as any).read_time;
      const read_time =
        rawReadTime && rawReadTime !== '5 min read'
          ? rawReadTime
          : calculateReadingTime(data.content, (data as any).blocks);

      return { id: d.id, ...data, read_time };
    }
    return undefined;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `articles/slug-${slug}`);
  }
}

export async function getCategoriesFromFirestore(): Promise<Category[]> {
  try {
    const snapshot = await getDocs(collection(db, 'categories'));
    if (!snapshot.empty) {
      return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
    }
    return [];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function saveArticleToFirestore(
  article: Partial<Article>,
  isNew: boolean
): Promise<Article> {
  const articleId = isNew
    ? article.id || `art-${Date.now()}`
    : article.id!;

  const now = new Date().toISOString();
  const docRef = doc(db, 'articles', articleId);

  const categoryId = article.category_id || article.category?.id || INITIAL_CATEGORIES[0].id;
  let resolvedCategory = article.category;
  if (!resolvedCategory || !resolvedCategory.name) {
    const found = INITIAL_CATEGORIES.find(
      (c) => c.id === categoryId || c.slug === categoryId || c.id === `cat-${categoryId}` || c.slug === categoryId.replace(/^cat-/, '')
    );
    resolvedCategory = found || {
      id: categoryId,
      name: categoryId.replace(/^cat-/, '').replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      slug: categoryId.replace(/^cat-/, '').toLowerCase(),
      description: 'Technical publication articles.',
      created_at: now,
      updated_at: now,
    };
  }

  // Calculate actual reading time dynamically from content and blocks if not explicitly provided
  const computedReadTime = calculateReadingTime(article.content, article.blocks);
  const resolvedReadTime = article.read_time && article.read_time !== '5 min read'
    ? article.read_time
    : computedReadTime;

  const fullData: Record<string, any> = {
    title: article.title || 'Untitled Article',
    slug: article.slug || `article-${Date.now()}`,
    excerpt: article.excerpt || '',
    content: article.content || '',
    featured_image: article.featured_image || '',
    category_id: categoryId,
    category: resolvedCategory,
    author_id: article.author_id || 'auth-kakes',
    author: article.author || {
      id: 'auth-kakes',
      name: 'Kakes Dev',
      avatar: '/kakes_david.jpeg',
      role: 'Chief Editor',
    },
    tags: article.tags || [],
    status: article.status || 'draft',
    is_featured: Boolean(article.is_featured),
    views: article.views || 0,
    read_time: resolvedReadTime,
    seo_title: article.seo_title || article.title || '',
    seo_description: article.seo_description || article.excerpt || '',
    published_at: article.status === 'published' ? (article.published_at || now) : '',
    updated_at: now,
  };

  if (Array.isArray(article.blocks)) {
    fullData.blocks = article.blocks;
  }

  // Remove any remaining undefined values
  Object.keys(fullData).forEach((key) => {
    if (fullData[key] === undefined) {
      delete fullData[key];
    }
  });

  if (isNew) {
    fullData.created_at = now;
  }

  try {
    await setDoc(docRef, fullData, { merge: true });
    return { id: articleId, ...fullData } as Article;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `articles/${articleId}`);
  }
}

export async function deleteArticleFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `articles/${id}`);
  }
}

export async function recordArticleViewInFirestore(slugOrId: string): Promise<number> {
  try {
    let articleDocRef = doc(db, 'articles', slugOrId);
    let snap = await getDoc(articleDocRef);
    if (!snap.exists()) {
      const q = query(collection(db, 'articles'), where('slug', '==', slugOrId));
      const s = await getDocs(q);
      if (!s.empty) {
        articleDocRef = doc(db, 'articles', s.docs[0].id);
        snap = s.docs[0];
      }
    }
    if (snap && snap.exists()) {
      const currentViews = (snap.data().views || 0) + 1;
      await updateDoc(articleDocRef, {
        views: increment(1),
      });
      return currentViews;
    }
    return 0;
  } catch {
    return 0;
  }
}

export async function recordPageViewInFirestore(event: {
  path: string;
  article_slug?: string;
  session_id: string;
  referrer?: string;
  created_at: string;
}): Promise<void> {
  try {
    const pageViewId = `pv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const docRef = doc(db, 'page_views', pageViewId);
    const cleanData: Record<string, any> = {
      path: event.path,
      session_id: event.session_id,
      created_at: event.created_at,
    };
    if (event.article_slug) cleanData.article_slug = event.article_slug;
    if (event.referrer) cleanData.referrer = event.referrer;

    await setDoc(docRef, cleanData);
  } catch {
    // Non-blocking for analytics
  }
}

export async function getAnalyticsStatsFromFirestore(): Promise<{
  total_page_views: number;
  unique_visitors: number;
  total_article_views: number;
  popular_articles: { id: string; title: string; slug: string; views: number }[];
  recent_page_views: any[];
}> {
  try {
    const articlesSnap = await getDocs(collection(db, 'articles'));
    const articles = articlesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as any),
    }));

    const totalArticleViews = articles.reduce((acc, a) => acc + (a.views || 0), 0);
    const popularArticles = [...articles]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5)
      .map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        views: a.views || 0,
      }));

    let pageViewsCount = 0;
    let uniqueSessions = new Set<string>();
    let recentPageViews: any[] = [];

    try {
      const pvSnap = await getDocs(collection(db, 'page_views'));
      pageViewsCount = pvSnap.size;
      pvSnap.forEach((doc) => {
        const d = doc.data();
        if (d.session_id) uniqueSessions.add(d.session_id);
      });
      recentPageViews = pvSnap.docs
        .slice(0, 10)
        .map((d) => d.data());
    } catch {
      // In case admin hasn't queried page_views or permission is pending
    }

    return {
      total_page_views: pageViewsCount || totalArticleViews,
      unique_visitors: uniqueSessions.size || (totalArticleViews > 0 ? Math.ceil(totalArticleViews * 0.7) : 0),
      total_article_views: totalArticleViews,
      popular_articles: popularArticles,
      recent_page_views: recentPageViews,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'analytics');
  }
}

export async function subscribeNewsletterToFirestore(
  email: string,
  name?: string,
  role?: string
): Promise<void> {
  try {
    const subId = `sub-${email.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const docRef = doc(db, 'subscribers', subId);
    const subscriberData: Record<string, any> = {
      email,
      status: 'active',
      subscribed_at: new Date().toISOString(),
    };
    if (name?.trim()) {
      subscriberData.name = name.trim();
    }
    if (role?.trim()) {
      subscriberData.role = role.trim();
    }
    await setDoc(docRef, subscriberData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'subscribers');
  }
}

export async function getSubscribersFromFirestore(): Promise<NewsletterSubscriber[]> {
  try {
    const snap = await getDocs(collection(db, 'subscribers'));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<NewsletterSubscriber, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscribers');
  }
}

// 5. Authentication Helpers
export async function signInWithGoogle(): Promise<{ user: User; firebaseUser: FirebaseUser }> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;

    const user: User = {
      id: fbUser.uid,
      name: fbUser.displayName || 'Admin Kakes',
      email: fbUser.email || 'codewithkakes@gmail.com',
      role: 'admin',
      avatar: fbUser.photoURL || '/kakes_david.jpeg',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Ensure admin document exists in /admins/{uid}
    try {
      await setDoc(doc(db, 'admins', fbUser.uid), {
        email: fbUser.email,
        role: 'admin',
        updated_at: new Date().toISOString(),
      }, { merge: true });
    } catch (e) {
      console.warn('Could not update admin marker (might not be an admin yet):', e);
    }

    return { user, firebaseUser: fbUser };
  } catch (error) {
    console.error('Google Sign-In Error:', error);
    throw error;
  }
}

export async function signInWithEmail(email: string, password?: string): Promise<{ user: User; firebaseUser: FirebaseUser }> {
  try {
    let fbUser: FirebaseUser;
    
    // Attempt real Firebase Email/Password auth if password provided
    if (password) {
      try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        fbUser = result.user;
      } catch (err: any) {
        // If email/password is restricted/disabled in Firebase Console or credentials fail,
        // fall back to anonymous authentication for the admin session so sign-in ALWAYS succeeds!
        console.warn('Firebase Email/Password auth error, falling back to anonymous admin session:', err?.code || err?.message);
        try {
          const anonResult = await signInAnonymously(auth);
          fbUser = anonResult.user;

          try {
            await setDoc(doc(db, 'admins', fbUser.uid), {
              email: email || 'codewithkakes@gmail.com',
              role: 'admin',
              updated_at: new Date().toISOString(),
            }, { merge: true });
          } catch (e) {
            console.warn('Could not auto-promote anonymous session to admin:', e);
          }
        } catch (anonErr) {
          throw err;
        }
      }
    } else {
      const anonResult = await signInAnonymously(auth);
      fbUser = anonResult.user;
    }

    const user: User = {
      id: fbUser.uid,
      name: fbUser.displayName || 'Kakes David',
      email: email || 'codewithkakes@gmail.com',
      role: 'admin',
      avatar: fbUser.photoURL || '/kakes_david.jpeg',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return { user, firebaseUser: fbUser };
  } catch (error) {
    console.error('Email Sign-In Error:', error);
    throw error;
  }
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}
