export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string[];
  category: 'AI' | 'Developer Tools' | 'Cybersecurity' | 'Tutorials' | 'Resources';
  author: {
    name: string;
    avatar: string;
    role: string;
  };
  date: string;
  readTime: string;
  image: string;
  featured?: boolean;
  trendingRank?: number;
  tags: string[];
}

export interface CategoryInfo {
  name: 'AI' | 'Developer Tools' | 'Cybersecurity' | 'Tutorials' | 'Resources';
  description: string;
  count: number;
  icon: string;
}

export const AUTHOR_KAKES = {
  name: 'Kakes David',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80',
  role: 'Software Architect & Tech Writer',
};

export const ARTICLES: Article[] = [
  {
    id: 'hero-openai-tools',
    slug: 'openai-unveils-new-tools-ai-agents',
    title: 'OpenAI Unveils New Tools That Make AI Agents More Powerful for Developers',
    excerpt: "OpenAI has introduced a new set of tools that give developers more control, better performance, and simpler ways to build AI agents. Here's what's new and how it changes the game.",
    content: [
      "The landscape of artificial intelligence continues to evolve at breakneck speed. Today, OpenAI announced a comprehensive suite of developer tooling engineered specifically to streamline autonomous agent workflows, state management, and real-time execution sandboxes.",
      "Key highlights include granular execution budgets, native function-calling verification, and reduced latency for multi-turn autonomous interactions. Developers can now orchestrate long-horizon reasoning agents without worrying about token blowups or runaway recursive loops.",
      "With these improvements, enterprise teams and solo developers alike can deploy specialized agents capable of browsing documentation, synthesizing telemetry logs, and submitting pull requests with human-in-the-loop safeguards.",
      "The platform updates also introduce structured output schemas that guarantee 100% adherence to complex TypeScript or JSON interfaces, removing the need for post-processing parsers."
    ],
    category: 'AI',
    author: AUTHOR_KAKES,
    date: 'Oct 6, 2026',
    readTime: '7 min read',
    image: '/src/assets/images/hero_openai_laptop_1791327071378.jpg',
    featured: true,
    tags: ['AI', 'OpenAI', 'Agents', 'Autonomous Systems', 'LLM']
  },
  {
    id: 'latest-1-free-tools',
    slug: '15-free-developer-tools-save-hours',
    title: '15 Free Developer Tools That Will Save You Hours',
    excerpt: 'From code editors to API testing tools, these free resources can help you work smarter and build faster.',
    content: [
      "Building modern web applications requires a robust stack, but your tooling budget shouldn't break the bank. Today's ecosystem features an unprecedented caliber of open-source and free-tier engineering utilities.",
      "We tested over 60 modern utilities across terminal management, API payload validation, database GUI browsing, and continuous profiling. Here are the 15 essentials every engineer should add to their daily toolbelt."
    ],
    category: 'Developer Tools',
    author: AUTHOR_KAKES,
    date: 'Oct 5, 2026',
    readTime: '5 min read',
    image: '/src/assets/images/article_developer_tools_1791327083134.jpg',
    tags: ['Developer Tools', 'Productivity', 'Open Source', 'CLI']
  },
  {
    id: 'latest-2-aws-gcp-azure',
    slug: 'aws-vs-google-cloud-vs-azure',
    title: 'AWS vs Google Cloud vs Azure: Which One is Right for You?',
    excerpt: 'A detailed comparison of the three major cloud platforms to help you choose the best fit for your needs.',
    content: [
      "Choosing a hyperscaler cloud partner is one of the most consequential decisions for early-stage infrastructure. Between AWS's massive service catalogue, Google Cloud's premier data and AI ecosystems, and Azure's tight enterprise integration, the trade-offs are subtle yet profound.",
      "In this comprehensive architectural benchmark, we break down pricing structures, container runtimes (ECS vs Cloud Run vs Container Apps), global latency, and developer ergonomics."
    ],
    category: 'Resources',
    author: AUTHOR_KAKES,
    date: 'Oct 4, 2026',
    readTime: '8 min read',
    image: '/src/assets/images/article_cloud_servers_1791327093975.jpg',
    tags: ['Cloud', 'DevOps', 'AWS', 'GCP', 'Azure', 'Kubernetes']
  },
  {
    id: 'latest-3-protect-website',
    slug: 'how-to-protect-your-website-common-attacks',
    title: 'How to Protect Your Website from Common Attacks',
    excerpt: 'Learn the most common web attacks and practical steps to keep your site secure in 2026.',
    content: [
      "Securing client applications against contemporary attack vectors requires defense-in-depth across the application layer, transport layer, and identity infrastructure.",
      "From token exfiltration and SSRF to rate-limiting vulnerabilities and supply chain dependency poisoning, we review concrete implementation recipes you can apply in production right away."
    ],
    category: 'Cybersecurity',
    author: AUTHOR_KAKES,
    date: 'Oct 3, 2026',
    readTime: '8 min read',
    image: '/src/assets/images/article_cybersecurity_1791327104374.jpg',
    tags: ['Cybersecurity', 'Web Security', 'OWASP', 'Penetration Testing']
  },
  {
    id: 'latest-4-future-ai-agents',
    slug: 'future-of-ai-agents-what-developers-need-to-know',
    title: 'The Future of AI Agents: What Developers Need to Know',
    excerpt: 'Explore how AI agents are evolving and what developers should prepare for in the coming years.',
    content: [
      "AI agents are transitioning from conversational novelty to deterministic system operators. In this analysis, we explore agent protocols, memory serialization, and asynchronous event loops.",
      "Learn what patterns will define the next decade of autonomous software architecture and how to stay ahead."
    ],
    category: 'AI',
    author: AUTHOR_KAKES,
    date: 'Oct 3, 2026',
    readTime: '7 min read',
    image: '/src/assets/images/article_ai_robot_1791327113943.jpg',
    tags: ['AI', 'Autonomous Systems', 'Software Engineering', 'Future Tech']
  },
  {
    id: 'trend-1-ai-video',
    slug: '10-best-free-ai-video-generators-2026',
    title: '10 Best Free AI Video Generators in 2026 (Tested & Compared)',
    excerpt: 'We evaluated rendering fidelity, temporal consistency, prompt compliance, and export watermarks across the top video AI models.',
    content: [
      "Generative video has made astonishing leaps in photorealism and temporal coherence.",
      "Explore the 10 top tools available today for creators and engineering pipelines."
    ],
    category: 'AI',
    author: AUTHOR_KAKES,
    date: 'Oct 6, 2026',
    readTime: '5 min read',
    image: '/src/assets/images/article_ai_robot_1791327113943.jpg',
    trendingRank: 1,
    tags: ['AI', 'Video Generation', 'Generative Media']
  },
  {
    id: 'trend-2-fastapi-aws',
    slug: 'how-to-deploy-fastapi-app-on-aws',
    title: 'How to Deploy a FastAPI App on AWS (Step by Step)',
    excerpt: 'A complete walkthrough covering containerization with Docker, deploying to ECS Fargate, configuring ALB, and setting up SSL.',
    content: [
      "FastAPI delivers exceptional throughput with modern async Python syntax. In this walkthrough, we package a FastAPI microservice and deploy it cleanly on AWS."
    ],
    category: 'Tutorials',
    author: AUTHOR_KAKES,
    date: 'Oct 5, 2026',
    readTime: '8 min read',
    image: '/src/assets/images/article_cloud_servers_1791327093975.jpg',
    trendingRank: 2,
    tags: ['FastAPI', 'Python', 'AWS', 'Docker']
  },
  {
    id: 'trend-3-best-dev-tools',
    slug: '15-best-developer-tools-every-programmer-should-know',
    title: 'The 15 Best Developer Tools Every Programmer Should Know',
    excerpt: 'From debugging proxies to automated refactoring tools, elevate your everyday coding speed and software craftsmanship.',
    content: [
      "Every senior developer relies on a carefully curated kit of dependable utilities. Here are the top 15 developer tools you should master this year."
    ],
    category: 'Developer Tools',
    author: AUTHOR_KAKES,
    date: 'Oct 4, 2026',
    readTime: '6 min read',
    image: '/src/assets/images/article_developer_tools_1791327083134.jpg',
    trendingRank: 3,
    tags: ['Developer Tools', 'Programming', 'Best Practices']
  },
  {
    id: 'trend-4-cybersecurity-beginners',
    slug: 'top-10-cybersecurity-tools-for-beginners',
    title: 'Top 10 Cybersecurity Tools for Beginners in 2026',
    excerpt: 'Hands-on network analyzers, vulnerability scanners, and password auditing tools designed to help newcomers grasp defensive security.',
    content: [
      "Getting started in cybersecurity requires safe, intuitive, yet authentic industry tools. Here is our vetted starter kit for budding security researchers."
    ],
    category: 'Cybersecurity',
    author: AUTHOR_KAKES,
    date: 'Oct 2, 2026',
    readTime: '7 min read',
    image: '/src/assets/images/article_cybersecurity_1791327104374.jpg',
    trendingRank: 4,
    tags: ['Cybersecurity', 'InfoSec', 'Beginners', 'Defensive Security']
  },
  {
    id: 'trend-5-docker-compose',
    slug: 'understanding-docker-compose-real-world-examples',
    title: 'Understanding Docker Compose with Real-World Examples',
    excerpt: 'Learn multi-container orchestration for local development: connecting Node.js, Postgres, Redis, and reverse proxy services with ease.',
    content: [
      "Docker Compose turns multi-service configuration into concise YAML declarations. We step through practical multi-tier configurations with live hot-reloading."
    ],
    category: 'Tutorials',
    author: AUTHOR_KAKES,
    date: 'Oct 1, 2026',
    readTime: '6 min read',
    image: '/src/assets/images/article_cloud_servers_1791327093975.jpg',
    trendingRank: 5,
    tags: ['Docker', 'DevOps', 'Containers', 'Tutorials']
  }
];

export const CATEGORIES: CategoryInfo[] = [
  {
    name: 'AI',
    description: 'Tools, tutorials, and the latest in artificial intelligence.',
    count: 14,
    icon: 'Brain'
  },
  {
    name: 'Developer Tools',
    description: 'Useful tools, resources and tips for developers.',
    count: 22,
    icon: 'Code2'
  },
  {
    name: 'Cybersecurity',
    description: 'Defensive engineering, threat modeling, and application security.',
    count: 18,
    icon: 'Shield'
  }
];
