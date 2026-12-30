import type { ToolDefinition } from '../../types/tool';

const tools: ToolDefinition[] = [
  {
    slug: 'kanban-board',
    category: 'utilities',
    milestone: 'M15',
    keywords: ['kanban', 'board'],
    load: () => import('./Planning'),
  },
  {
    slug: 'flashcards',
    category: 'utilities',
    milestone: 'M15',
    keywords: ['flashcards'],
    load: () => import('./Planning'),
  },
  {
    slug: 'study-planner',
    category: 'utilities',
    milestone: 'M15',
    keywords: ['study', 'planner'],
    load: () => import('./Planning'),
  },
  {
    slug: 'gpa-calculator',
    category: 'utilities',
    milestone: 'M15',
    keywords: ['gpa', 'calculator'],
    load: () => import('./Planning'),
  },
  {
    slug: 'inventory-manager',
    category: 'business',
    milestone: 'M15',
    keywords: ['inventory', 'manager'],
    load: () => import('./Planning'),
  },
  {
    slug: 'form-builder',
    category: 'business',
    milestone: 'M15',
    keywords: ['form', 'builder'],
    load: () => import('./LocalFiles'),
  },
  {
    slug: 'log-viewer',
    category: 'developer',
    milestone: 'M15',
    keywords: ['log', 'viewer'],
    load: () => import('./LocalFiles'),
  },
];
export default tools;
