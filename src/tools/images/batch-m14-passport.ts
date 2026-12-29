import type { ToolDefinition } from '../../types/tool';
const tools: ToolDefinition[] = [
  {
    slug: 'passport-photo-maker',
    category: 'images',
    milestone: 'M14',
    accepts: {
      extensions: ['.jpg', '.jpeg', '.png', '.webp'],
      mimes: ['image/jpeg', 'image/png', 'image/webp'],
    },
    keywords: [
      'passport',
      'photo',
      'size',
      'ID',
      'visa',
      'print',
      'transparent',
      'background',
      '35x45',
      '2x2',
    ],
    load: () => import('./PassportPhoto'),
  },
];
export default tools;
