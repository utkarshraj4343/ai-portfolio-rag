export interface SocialLink {
  label: string
  url: string
  icon: 'github' | 'linkedin' | 'code' | 'terminal' | 'mail'
}

export interface ExperienceItem {
  company: string
  role: string
  location: string
  duration: string
  project?: string
  stack: string[]
  highlights: string[]
}

export interface SkillGroup {
  category: string
  items: string[]
}

export interface ProjectItem {
  title: string
  subtitle: string
  year: string
  description: string
  stack: string[]
  repoUrl?: string
  featured?: boolean
  aiPrompt: string
}

export const PROFILE = {
  name: 'Utkarsh Raj',
  initials: 'UR',
  role: 'Associate Software Developer · AI & Full-Stack',
  tagline:
    'Building agentic developer tools, RAG pipelines, and crisp full-stack web experiences.',
  location: 'Hyderabad, India',
  availability: 'Open to Software & AI Engineering opportunities',
  // Points to frontend/public/profile picture.jpg. Set to "" for the monogram badge.
  avatarUrl: '/profile%20picture.jpg',
  email: 'utkarshraj4343@gmail.com',
  education: {
    school: 'Vellore Institute of Technology — Bhopal, India',
    degree: 'B.Tech in Computer Science and Engineering',
    score: 'CGPA 8.88',
    duration: '06/2021 – 07/2025',
  },
  stats: [
    { label: 'LeetCode', value: '300+' },
    { label: 'GeeksforGeeks', value: '150+' },
    { label: 'Agent Tools Built', value: '20+' },
    { label: 'B.Tech CGPA', value: '8.88' },
  ],
  certifications: [
    'AWS Certified Cloud Practitioner',
    'Ethunus MERN Stack Certificate',
    'Claude Certified Developer Foundations',
  ],
  socials: [
    { label: 'GitHub', url: 'https://github.com/utkarshraj4343', icon: 'github' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/utkarshraj4343/', icon: 'linkedin' },
    { label: 'LeetCode', url: 'https://leetcode.com/u/utkarsh_4343/', icon: 'code' },
    { label: 'GeeksforGeeks', url: 'https://www.geeksforgeeks.org/user/utkarshrtjxc/', icon: 'terminal' },
    { label: 'Email', url: 'mailto:utkarshraj4343@gmail.com', icon: 'mail' },
  ] satisfies SocialLink[],
}

export const EXPERIENCE: ExperienceItem[] = [
  {
    company: 'Ascendion',
    role: 'Associate Software Developer',
    location: 'Hyderabad, India',
    duration: '07/2025 – Present',
    project: 'AAVA CODE — Enterprise AI Pair-Programming & Agentic IDE Platform',
    stack: ['TypeScript', 'React 18', 'VS Code API', 'Vite', 'Redux Toolkit', 'Python', 'FastAPI'],
    highlights: [
      'Spearheaded greenfield development of an enterprise VS Code AI assistant with codebase-aware chat, autonomous code-editing agents, and semantic search across thousands of repositories.',
      'Built the prompt composer in React 18, Redux Toolkit, and Tiptap featuring inline @-mentions for files, symbols, and workflows plus custom slash commands.',
      'Designed an extensible Tool Registry housing 20+ agent tools (AST symbol graphs, BM25/vector retrieval, patch generation, web fetch) governed by Human-in-the-Loop autonomy levels.',
      'Integrated IDE clients with Python FastAPI microservices for secure token injection, dynamic model switching, and streaming workflow execution.',
    ],
  },
  {
    company: 'Ethunus',
    role: 'Project Intern',
    location: 'Remote',
    duration: '08/2023',
    project: 'Metrics Admin Dashboard',
    stack: ['React.js', 'REST APIs', 'Responsive UI'],
    highlights: [
      'Developed an Admin Dashboard in React.js to manage and visualize key data metrics in real time.',
      'Implemented intuitive CRUD flows, responsive layouts, and clean navigation.',
    ],
  },
]

export const SKILL_GROUPS: SkillGroup[] = [
  {
    category: 'Languages',
    items: ['TypeScript', 'JavaScript', 'Python', 'C++', 'SQL'],
  },
  {
    category: 'Frontend',
    items: ['React 18/19', 'Redux Toolkit', 'Vite', 'Tailwind CSS', 'Tiptap', 'VS Code API'],
  },
  {
    category: 'Backend & AI',
    items: ['FastAPI', 'Node.js', 'Express.js', 'RAG Pipelines', 'Embeddings', 'WebSockets', 'SSE'],
  },
  {
    category: 'Data & Tooling',
    items: ['Pinecone', 'PostgreSQL', 'pgvector', 'MongoDB', 'MySQL', 'Redis', 'Docker', 'Git'],
  },
]

export const PROJECTS: ProjectItem[] = [
  {
    title: 'CodePilot',
    subtitle: 'AI-Powered Engineering Assistant',
    year: '2026',
    featured: true,
    description:
      'Developer assistant for GitHub repositories supporting codebase Q&A, semantic code search, automated code analysis, and real-time streaming over FastAPI + WebSockets.',
    stack: ['React', 'TypeScript', 'FastAPI', 'PostgreSQL', 'pgvector', 'Redis', 'Docker'],
    aiPrompt: 'Tell me about CodePilot and how its RAG pipeline works.',
  },
  {
    title: 'RetailFlow Frontend',
    subtitle: 'Modern Retail Dashboard UI',
    year: 'GitHub',
    description:
      'Component-driven frontend application built with React and TypeScript for streamlined retail operations and dashboard analytics.',
    stack: ['React', 'TypeScript', 'Tailwind CSS'],
    repoUrl: 'https://github.com/utkarshraj4343/retailflow-frontend',
    aiPrompt: 'Explain the architecture and key files in retailflow-frontend.',
  },
  {
    title: 'Insurance Management App',
    subtitle: 'Full-Stack Policy Platform',
    year: 'GitHub',
    description:
      'Web application for managing insurance policies, user workflows, and core domain data with structured API endpoints.',
    stack: ['JavaScript', 'Full-Stack', 'REST API'],
    repoUrl: 'https://github.com/utkarshraj4343/insurance-management-application',
    aiPrompt: 'What does the insurance-management-application repo do?',
  },
  {
    title: 'MEAN CI/CD Pipeline',
    subtitle: 'Automated Build & Deployment',
    year: 'GitHub',
    description:
      'MEAN stack project wired with CI/CD automation demonstrating reliable build, test, and deployment workflows.',
    stack: ['MongoDB', 'Express', 'Angular', 'Node.js', 'CI/CD'],
    repoUrl: 'https://github.com/utkarshraj4343/mean-ci-cd-1',
    aiPrompt: 'Summarize the mean-ci-cd-1 repository.',
  },
  {
    title: 'Banking App',
    subtitle: 'Core Banking Workflows',
    year: 'GitHub',
    description:
      'Application modeling everyday banking operations, account management, and transaction flows.',
    stack: ['JavaScript', 'Full-Stack', 'APIs'],
    repoUrl: 'https://github.com/utkarshraj4343/Banking-App',
    aiPrompt: 'Walk me through the Banking-App repository.',
  },
]

export const STARTER_QUESTIONS: string[] = [
  'What GenAI projects have you built?',
  'How did you design your RAG pipeline?',
  'Summarize your backend experience',
  'Tell me about your work at Ascendion',
]
