import type { ToolDefinition } from '../../types/tool';

const tools: ToolDefinition[] = [{
  slug: 'monthly-expenses',
  category: 'utilities',
  secondaryCategories: ['business'],
  milestone: 'M5.6',
  featured: true,
  keywords: ['expense manager','spending','monthly budget','bill','money','grocery','medical','todo','to-do','tasks'],
  load: () => import('./MonthlyExpenses')
}];

export default tools;
