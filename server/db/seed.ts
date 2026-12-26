import bcrypt from 'bcryptjs';
import { RelationalDatabaseSchema, AdvertiserEntity, AdCampaignEntity } from './schema.js';

export function getInitialSeedData(): RelationalDatabaseSchema {
  // Pre-hashed password for 'admin123'
  // $2a$10$wTqS8i4Ksm8D5fVp00465.v25ZqWb1r65z1GjR8y7sZz8oY6z3wO6
  const passwordHash = bcrypt.hashSync('admin123', 10);

  const users = [
    {
      id: 'usr-kakes-01',
      name: 'Kakes David',
      email: 'codewithkakes@gmail.com',
      password_hash: passwordHash,
      role: 'admin' as const,
      avatar: '/kakes_david.jpeg',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'usr-alex-02',
      name: 'Alex Vance',
      email: 'alex@codewithkakes.com',
      password_hash: passwordHash,
      role: 'author' as const,
      avatar: '/kakes_david.jpeg',
      created_at: '2026-02-01T00:00:00.000Z',
      updated_at: '2026-02-01T00:00:00.000Z',
    },
  ];

  const categories = [
    {
      id: 'cat-ai',
      name: 'AI',
      slug: 'ai',
      description: 'Tools, tutorials, and the latest in artificial intelligence and autonomous agents.',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-dev-tools',
      name: 'Developer Tools',
      slug: 'developer-tools',
      description: 'Useful tools, resources, and speed-boosting utilities for modern programmers.',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-cybersecurity',
      name: 'Cybersecurity',
      slug: 'cybersecurity',
      description: 'Defensive engineering, OWASP vulnerability breakdowns, and web security protocols.',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-tutorials',
      name: 'Tutorials',
      slug: 'tutorials',
      description: 'Hands-on architectural walkthroughs and production implementation guides.',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-resources',
      name: 'Resources',
      slug: 'resources',
      description: 'Curated developer toolkits, design tokens, architecture blueprints, and cheatsheets.',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-daily-life',
      name: 'Daily Life & News',
      slug: 'daily-life',
      description: 'Normal daily articles, news, business, finance, food, jobs, and lifestyle updates.',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
  ];

  const tags = [
    { id: 'tag-ai', name: 'AI', slug: 'ai', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-openai', name: 'OpenAI', slug: 'openai', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-agents', name: 'Agents', slug: 'agents', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-cloud', name: 'Cloud', slug: 'cloud', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-aws', name: 'AWS', slug: 'aws', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-devops', name: 'DevOps', slug: 'devops', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-docker', name: 'Docker', slug: 'docker', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-security', name: 'Cybersecurity', slug: 'cybersecurity', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-productivity', name: 'Productivity', slug: 'productivity', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'tag-python', name: 'Python', slug: 'python', created_at: '2026-01-01T00:00:00.000Z' },
  ];

  const articles = [
    {
      id: 'art-01-openai',
      title: 'OpenAI Unveils New Tools That Make AI Agents More Powerful for Developers',
      slug: 'openai-unveils-new-tools-that-make-ai-agents-more-powerful-for-developers',
      excerpt: "OpenAI has introduced a new set of tools that give developers more control, better performance, and simpler ways to build AI agents. Here's what's new and how it changes the game.",
      content: `The landscape of artificial intelligence continues to evolve at breakneck speed. Today, OpenAI announced a comprehensive suite of developer tooling engineered specifically to streamline autonomous agent workflows, state management, and real-time execution sandboxes.

### Granular Execution Budgets and Safety
Key highlights include granular execution budgets, native function-calling verification, and reduced latency for multi-turn autonomous interactions. Developers can now orchestrate long-horizon reasoning agents without worrying about token blowups or runaway recursive loops.

### Human-in-the-Loop Safeguards
With these improvements, enterprise teams and solo developers alike can deploy specialized agents capable of browsing documentation, synthesizing telemetry logs, and submitting pull requests with human-in-the-loop safeguards.

\`\`\`typescript
import { AgentPipeline } from '@codewithkakes/tools';

const agent = new AgentPipeline({
  model: 'gemini-2.5-pro',
  temperature: 0.2,
  maxSteps: 8,
  securityGuardrails: true,
});

export async function runWorkflow(query: string) {
  const result = await agent.execute({ query });
  return result.output;
}
\`\`\`

The platform updates also introduce structured output schemas that guarantee 100% adherence to complex TypeScript or JSON interfaces, removing the need for post-processing parsers.`,
      featured_image: '/src/assets/images/hero_openai_laptop_1791327071378.jpg',
      category_id: 'cat-ai',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: true,
      views: 3420,
      seo_title: 'OpenAI Unveils New Tools for AI Agent Developers | CodeWithKakes',
      seo_description: "Learn how OpenAI's new developer tools give engineers more control, lower latency, and simpler ways to build autonomous AI agents.",
      published_at: '2026-10-06T12:00:00.000Z',
      created_at: '2026-10-06T12:00:00.000Z',
      updated_at: '2026-10-06T12:00:00.000Z',
    },
    {
      id: 'art-02-dev-tools',
      title: '15 Free Developer Tools That Will Save You Hours',
      slug: '15-free-developer-tools-that-will-save-you-hours',
      excerpt: 'From code editors to API testing tools, these free resources can help you work smarter and build faster.',
      content: `Building modern web applications requires a robust stack, but your tooling budget shouldn't break the bank. Today's ecosystem features an unprecedented caliber of open-source and free-tier engineering utilities.

We tested over 60 modern utilities across terminal management, API payload validation, database GUI browsing, and continuous profiling. Here are the 15 essentials every engineer should add to their daily toolbelt.

### Key Tools Overview
- **Hoppscotch**: Lightweight web-based API testing with WebSocket and GraphQL support.
- **lazygit**: Simple terminal UI for git commands with instant keystroke responsiveness.
- **mitmproxy**: Interactive man-in-the-middle HTTPS proxy for inspecting mobile and web client traffic.
- **K6**: High-performance load testing tool written in Go with JavaScript test scripting.`,
      featured_image: '/src/assets/images/article_developer_tools_1791327083134.jpg',
      category_id: 'cat-dev-tools',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: false,
      views: 2890,
      seo_title: '15 Free Developer Tools That Will Save You Hours | CodeWithKakes',
      seo_description: 'Discover 15 exceptional free and open-source tools to streamline your engineering workflow and accelerate shipping.',
      published_at: '2026-10-05T10:00:00.000Z',
      created_at: '2026-10-05T10:00:00.000Z',
      updated_at: '2026-10-05T10:00:00.000Z',
    },
    {
      id: 'art-03-cloud-comparison',
      title: 'AWS vs Google Cloud vs Azure: Which One is Right for You?',
      slug: 'aws-vs-google-cloud-vs-azure-which-one-is-right-for-you',
      excerpt: 'A detailed comparison of the three major cloud platforms to help you choose the best fit for your needs.',
      content: `Choosing a hyperscaler cloud partner is one of the most consequential decisions for early-stage infrastructure. Between AWS's massive service catalogue, Google Cloud's premier data and AI ecosystems, and Azure's tight enterprise integration, the trade-offs are subtle yet profound.

### 1. Compute and Serverless
- **AWS**: Lambda, ECS Fargate, EC2 offer unmatched granularity and configuration parameters.
- **Google Cloud**: Cloud Run stands out as the most developer-friendly container runtime on the market.
- **Azure**: Container Apps provide deep integration with Microsoft Active Directory and enterprise identity.

### 2. Pricing and Cost Governance
Predictability matters more than theoretical per-second discounts. We review egress pricing, committed use contracts, and egress fees across all three giants.`,
      featured_image: '/src/assets/images/article_cloud_servers_1791327093975.jpg',
      category_id: 'cat-resources',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: false,
      views: 2410,
      seo_title: 'AWS vs Google Cloud vs Azure: Cloud Platform Comparison | CodeWithKakes',
      seo_description: 'Comprehensive architectural benchmark comparing AWS, Google Cloud, and Azure across compute, networking, and cost.',
      published_at: '2026-10-04T09:00:00.000Z',
      created_at: '2026-10-04T09:00:00.000Z',
      updated_at: '2026-10-04T09:00:00.000Z',
    },
    {
      id: 'art-04-security',
      title: 'How to Protect Your Website from Common Attacks',
      slug: 'how-to-protect-your-website-from-common-attacks',
      excerpt: 'Learn the most common web attacks and practical steps to keep your site secure in 2026.',
      content: `Securing client applications against contemporary attack vectors requires defense-in-depth across the application layer, transport layer, and identity infrastructure.

### The Modern Threat Surface
From token exfiltration and SSRF to rate-limiting vulnerabilities and supply chain dependency poisoning, attackers increasingly target build pipelines and client-side credential storage.

### Actionable Security Checklist
1. **Enforce Strict Content Security Policy (CSP)**: Prevent unauthorized scripts from executing in the user context.
2. **Implement Rate Limiting**: Protect authentication endpoints against credential stuffing with token buckets.
3. **Audit Third-Party Packages**: Automate vulnerability scanning with tools like Snyk and Dependabot on every pull request.`,
      featured_image: '/src/assets/images/article_cybersecurity_1791327104374.jpg',
      category_id: 'cat-cybersecurity',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: false,
      views: 1980,
      seo_title: 'How to Protect Your Website from Common Attacks | CodeWithKakes',
      seo_description: 'Practical security checklist to safeguard modern web applications against OWASP Top 10 vulnerabilities in 2026.',
      published_at: '2026-10-03T14:30:00.000Z',
      created_at: '2026-10-03T14:30:00.000Z',
      updated_at: '2026-10-03T14:30:00.000Z',
    },
    {
      id: 'art-05-future-agents',
      title: 'The Future of AI Agents: What Developers Need to Know',
      slug: 'the-future-of-ai-agents-what-developers-need-to-know',
      excerpt: 'Explore how AI agents are evolving and what developers should prepare for in the coming years.',
      content: `AI agents are transitioning from conversational novelty to deterministic system operators. In this analysis, we explore agent protocols, memory serialization, and asynchronous event loops.

### Deterministic State Machines vs Pure Prompts
The most successful agent architectures treat LLMs as reasoning engines within strongly-typed state machines rather than open-ended conversationalists. This guarantees bounded execution and deterministic retries.`,
      featured_image: '/src/assets/images/article_ai_robot_1791327113943.jpg',
      category_id: 'cat-ai',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: false,
      views: 1850,
      seo_title: 'The Future of AI Agents: What Developers Need to Know | CodeWithKakes',
      seo_description: 'An architectural deep-dive into autonomous agent protocols, memory serialization, and asynchronous event loops.',
      published_at: '2026-10-03T08:00:00.000Z',
      created_at: '2026-10-03T08:00:00.000Z',
      updated_at: '2026-10-03T08:00:00.000Z',
    },
    {
      id: 'art-06-docker-compose',
      title: 'Understanding Docker Compose with Real-World Examples',
      slug: 'understanding-docker-compose-with-real-world-examples',
      excerpt: 'Learn multi-container orchestration for local development: connecting Node.js, Postgres, Redis, and reverse proxy services with ease.',
      content: `Docker Compose turns multi-service configuration into concise YAML declarations. We step through practical multi-tier configurations with live hot-reloading.

### Standard Full-Stack Compose Structure
Learn how volume mounts, healthchecks, and internal networks eliminate environment inconsistencies forever.`,
      featured_image: '/src/assets/images/article_cloud_servers_1791327093975.jpg',
      category_id: 'cat-tutorials',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: false,
      views: 1620,
      seo_title: 'Understanding Docker Compose with Real-World Examples | CodeWithKakes',
      seo_description: 'Master multi-container local development environments with Docker Compose, PostgreSQL, Redis, and reverse proxies.',
      published_at: '2026-10-01T11:00:00.000Z',
      created_at: '2026-10-01T11:00:00.000Z',
      updated_at: '2026-10-01T11:00:00.000Z',
    },
    {
      id: 'art-07-fastapi-aws',
      title: 'How to Deploy a FastAPI App on AWS (Step by Step)',
      slug: 'how-to-deploy-a-fastapi-app-on-aws-step-by-step',
      excerpt: 'A complete walkthrough covering containerization with Docker, deploying to ECS Fargate, configuring ALB, and setting up SSL.',
      content: `FastAPI delivers exceptional throughput with modern async Python syntax. In this walkthrough, we package a FastAPI microservice and deploy it cleanly on AWS.`,
      featured_image: '/src/assets/images/article_cloud_servers_1791327093975.jpg',
      category_id: 'cat-tutorials',
      author_id: 'usr-kakes-01',
      status: 'published' as const,
      is_featured: false,
      views: 3100,
      seo_title: 'How to Deploy a FastAPI App on AWS Step by Step | CodeWithKakes',
      seo_description: 'Complete guide to deploying production-ready FastAPI apps on AWS ECS Fargate with custom domains and SSL.',
      published_at: '2026-09-28T14:00:00.000Z',
      created_at: '2026-09-28T14:00:00.000Z',
      updated_at: '2026-09-28T14:00:00.000Z',
    },
    {
      id: 'art-08-draft-sample',
      title: 'Upcoming: Benchmarking LLM Inferences on Edge Devices',
      slug: 'benchmarking-llm-inferences-on-edge-devices',
      excerpt: 'A work-in-progress draft evaluating quantization levels and memory latency on consumer hardware.',
      content: `This article is currently in draft mode for internal review by editorial staff. Testing Apple Silicon M3 Max vs Snapdragon X Elite.`,
      featured_image: '/src/assets/images/article_ai_robot_1791327113943.jpg',
      category_id: 'cat-ai',
      author_id: 'usr-kakes-01',
      status: 'draft' as const,
      is_featured: false,
      views: 0,
      seo_title: 'Benchmarking LLM Inferences on Edge Devices | CodeWithKakes',
      seo_description: 'Draft review of edge inference benchmarks.',
      created_at: '2026-10-06T15:00:00.000Z',
      updated_at: '2026-10-06T15:00:00.000Z',
    },
  ];

  const article_tags = [
    { article_id: 'art-01-openai', tag_id: 'tag-ai' },
    { article_id: 'art-01-openai', tag_id: 'tag-openai' },
    { article_id: 'art-01-openai', tag_id: 'tag-agents' },
    { article_id: 'art-02-dev-tools', tag_id: 'tag-productivity' },
    { article_id: 'art-03-cloud-comparison', tag_id: 'tag-cloud' },
    { article_id: 'art-03-cloud-comparison', tag_id: 'tag-aws' },
    { article_id: 'art-03-cloud-comparison', tag_id: 'tag-devops' },
    { article_id: 'art-04-security', tag_id: 'tag-security' },
    { article_id: 'art-05-future-agents', tag_id: 'tag-ai' },
    { article_id: 'art-05-future-agents', tag_id: 'tag-agents' },
    { article_id: 'art-06-docker-compose', tag_id: 'tag-docker' },
    { article_id: 'art-06-docker-compose', tag_id: 'tag-devops' },
    { article_id: 'art-07-fastapi-aws', tag_id: 'tag-python' },
    { article_id: 'art-07-fastapi-aws', tag_id: 'tag-aws' },
  ];

  const newsletter_subscribers = [
    {
      id: 'sub-01',
      email: 'codewithkakes@gmail.com',
      name: 'Kakes David',
      status: 'active' as const,
      subscribed_at: '2026-09-01T10:00:00.000Z',
    },
    {
      id: 'sub-02',
      email: 'sarah.engineer@techcorp.io',
      name: 'Sarah Chen',
      status: 'active' as const,
      subscribed_at: '2026-09-15T14:30:00.000Z',
    },
  ];

  const advertisers: AdvertiserEntity[] = [
    {
      id: 'adv-neon-01',
      name: 'Neon Serverless Postgres',
      contact_name: 'Sarah Lin',
      email: 'partnerships@neon.tech',
      phone: '+1 415-555-0192',
      website_url: 'https://neon.tech',
      description: 'Serverless Postgres built for scale and instant branching for modern developers.',
      internal_notes: 'Key partner for backend and cloud databases.',
      is_archived: false,
      created_at: '2026-09-01T00:00:00.000Z',
      updated_at: '2026-09-01T00:00:00.000Z',
    },
    {
      id: 'adv-cursor-02',
      name: 'Cursor AI',
      contact_name: 'Elena Vance',
      email: 'ads@cursor.sh',
      phone: '+1 415-555-0144',
      website_url: 'https://cursor.sh',
      description: 'The AI-first Code Editor built for software engineering productivity.',
      internal_notes: 'Direct sponsorship contract.',
      is_archived: false,
      created_at: '2026-09-10T00:00:00.000Z',
      updated_at: '2026-09-10T00:00:00.000Z',
    },
    {
      id: 'adv-supabase-03',
      name: 'Supabase',
      contact_name: 'Mark Tech',
      email: 'sponsor@supabase.com',
      phone: '+1 415-555-0188',
      website_url: 'https://supabase.com',
      description: 'The open source Firebase alternative with real-time PostgreSQL database and auth.',
      internal_notes: 'Quarterly sponsor for tutorials and dev tools.',
      is_archived: false,
      created_at: '2026-09-15T00:00:00.000Z',
      updated_at: '2026-09-15T00:00:00.000Z',
    },
  ];

  const ad_campaigns: AdCampaignEntity[] = [
    {
      id: 'camp-cursor-active',
      name: 'Cursor AI Code Assistant Promo',
      advertiser_id: 'adv-cursor-02',
      ad_format: 'banner',
      placement_id: 'homepage_top_banner',
      start_at: '2026-10-01T00:00:00.000Z',
      end_at: '2026-11-01T00:00:00.000Z',
      timezone: 'UTC',
      status: 'active',
      destination_url: 'https://cursor.sh',
      image_url: '/images/hero_openai_laptop_1791327071378.jpg',
      headline: 'Supercharge Your Engineering with Cursor AI',
      description: 'Build software faster with inline predictions and intelligent agents.',
      cta_label: 'Download Free',
      alt_text: 'Cursor AI Editor Banner',
      sponsored_label: 'Sponsored',
      payment_status: 'paid',
      agreed_price: 1200,
      created_at: '2026-09-28T10:00:00.000Z',
      updated_at: '2026-10-01T00:00:00.000Z',
    },
    {
      id: 'camp-neon-scheduled',
      name: 'Neon Serverless Postgres Special',
      advertiser_id: 'adv-neon-01',
      ad_format: 'banner',
      placement_id: 'article_top_banner',
      start_at: '2026-10-15T00:00:00.000Z',
      end_at: '2026-11-15T00:00:00.000Z',
      timezone: 'UTC',
      status: 'scheduled',
      destination_url: 'https://neon.tech',
      image_url: '/images/article_cloud_servers_1791327093975.jpg',
      headline: 'Instant Postgres Databases on AWS and Azure',
      description: 'Zero maintenance, automated branching, and autoscaling to zero.',
      cta_label: 'Start Free',
      alt_text: 'Neon Cloud Database',
      sponsored_label: 'Partner',
      payment_status: 'paid',
      agreed_price: 950,
      created_at: '2026-10-02T11:00:00.000Z',
      updated_at: '2026-10-02T11:00:00.000Z',
    },
    {
      id: 'camp-supabase-paused',
      name: 'Supabase Vector Embeddings Spotlight',
      advertiser_id: 'adv-supabase-03',
      ad_format: 'banner',
      placement_id: 'homepage_content_banner',
      start_at: '2026-10-05T00:00:00.000Z',
      end_at: '2026-11-05T00:00:00.000Z',
      timezone: 'UTC',
      status: 'paused',
      destination_url: 'https://supabase.com',
      image_url: '/images/article_developer_tools_1791327083134.jpg',
      headline: 'Store Vector Embeddings at Scale with Supabase',
      description: 'PostgreSQL with pgvector for fast hybrid semantic search.',
      cta_label: 'Explore Vectors',
      alt_text: 'Supabase Vector Database',
      sponsored_label: 'Sponsored',
      payment_status: 'unpaid',
      agreed_price: 800,
      created_at: '2026-10-03T09:00:00.000Z',
      updated_at: '2026-10-06T14:00:00.000Z',
    },
    {
      id: 'camp-neon-completed',
      name: 'Summer Developer Tooling Showcase',
      advertiser_id: 'adv-neon-01',
      ad_format: 'banner',
      placement_id: 'article_sidebar',
      start_at: '2026-08-01T00:00:00.000Z',
      end_at: '2026-09-01T00:00:00.000Z',
      timezone: 'UTC',
      status: 'completed',
      destination_url: 'https://neon.tech',
      image_url: '/images/article_cloud_servers_1791327093975.jpg',
      headline: 'Fast Cloud Database Deployments',
      description: 'Spin up full database branches in under 1 second.',
      cta_label: 'Learn More',
      alt_text: 'Neon Postgres Showcase',
      sponsored_label: 'Sponsored',
      payment_status: 'paid',
      agreed_price: 1500,
      created_at: '2026-07-25T10:00:00.000Z',
      updated_at: '2026-09-01T00:00:00.000Z',
    },
    {
      id: 'camp-cursor-draft',
      name: 'Cursor Enterprise Security Whitepaper',
      advertiser_id: 'adv-cursor-02',
      ad_format: 'banner',
      placement_id: 'article_in_content',
      start_at: '2026-10-20T00:00:00.000Z',
      end_at: '2026-11-20T00:00:00.000Z',
      timezone: 'UTC',
      status: 'draft',
      destination_url: 'https://cursor.sh/security',
      image_url: '/images/article_cybersecurity_1791327104374.jpg',
      headline: 'Zero-Retention Privacy for AI Engineering',
      description: 'SOC 2 Type II certified AI development environment.',
      cta_label: 'Read Whitepaper',
      alt_text: 'Cursor Security',
      sponsored_label: 'Sponsored',
      payment_status: 'unpaid',
      created_at: '2026-10-07T12:00:00.000Z',
      updated_at: '2026-10-07T12:00:00.000Z',
    },
    {
      id: 'camp-supabase-pending',
      name: 'Supabase Realtime Multiplayer Engine',
      advertiser_id: 'adv-supabase-03',
      ad_format: 'banner',
      placement_id: 'category_top_banner',
      start_at: '2026-10-18T00:00:00.000Z',
      end_at: '2026-11-18T00:00:00.000Z',
      timezone: 'UTC',
      status: 'pending_approval',
      destination_url: 'https://supabase.com/realtime',
      image_url: '/images/article_ai_robot_1791327113943.jpg',
      headline: 'Multiplayer WebSockets at Global Scale',
      description: 'Broadcast and Presence with low-latency global clusters.',
      cta_label: 'Try Realtime',
      alt_text: 'Supabase Realtime',
      sponsored_label: 'Partner',
      payment_status: 'unpaid',
      created_at: '2026-10-08T09:00:00.000Z',
      updated_at: '2026-10-08T09:00:00.000Z',
    },
  ];

  return {
    users,
    categories,
    tags,
    article_tags,
    articles,
    newsletter_subscribers,
    advertisers,
    ad_campaigns,
  };
}
