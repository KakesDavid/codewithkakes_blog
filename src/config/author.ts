/**
 * Author profile used by the About page, article bylines, structured data (SEO)
 * and the footer. Update the social links here — empty links are hidden automatically.
 */
export const AUTHOR_PROFILE = {
  name: 'Kakes David',
  jobTitle: 'Software Engineer',
  email: 'codewithkakes@gmail.com',
  location: 'Lagos, Nigeria',
  avatar: '/kakes_david.jpeg',
  portfolio: 'https://codewithkakes.netlify.app/',
  shortBio:
    'Software engineer writing practical, no-fluff guides on AI, web development, cloud and developer tools.',
  bio: [
    'I’m Kakes David, a software engineer based in Lagos, Nigeria. I started programming in 2020, at 13, out of pure curiosity about how the web works — and by January 2022 I had landed my first web developer role.',
    'Since then I’ve built products used by real people: AirQuiz, a quiz-and-airtime platform that crossed 1,000 users in its first month; Naija Budget Planner, a budgeting tool for Nigerians; Naija Receipt Generator for small businesses; and client websites delivered in under a week.',
    'CodeWithKakes is where I share what I learn while building — clear explanations of AI, frontend and backend development, cloud, cybersecurity and the tools that make developers faster. Every guide is written to be useful the day you read it.',
  ],
  skills: ['React', 'React Native', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Django', 'Firebase', 'Figma', 'Unity / C#'],
  languages: ['English', 'Igbo'],
  social: {
    linkedin: '',
    x: '',
    youtube: '',
    github: 'https://github.com/KakesDavid',
  },
} as const;

export type SocialKey = keyof typeof AUTHOR_PROFILE.social;

export const SOCIAL_LABELS: Record<SocialKey, string> = {
  linkedin: 'LinkedIn',
  x: 'X (Twitter)',
  youtube: 'YouTube',
  github: 'GitHub',
};

/** Only the social links that have been filled in. */
export function getSocialLinks(): { key: SocialKey; label: string; url: string }[] {
  return (Object.keys(AUTHOR_PROFILE.social) as SocialKey[])
    .map((key) => ({ key, label: SOCIAL_LABELS[key], url: AUTHOR_PROFILE.social[key] as string }))
    .filter((s) => /^https:\/\//.test(s.url));
}

/** Profile URLs for schema.org `sameAs` (helps Google connect the author to their profiles). */
export function getSameAsLinks(): string[] {
  return [...getSocialLinks().map((s) => s.url), AUTHOR_PROFILE.portfolio].filter(Boolean);
}
