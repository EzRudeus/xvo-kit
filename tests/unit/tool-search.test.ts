import { expect, test } from 'vitest';
import { getAllTools, searchTools } from '../../src/tools/registry';

test('every registered tool is reachable by its displayed path and a copied link', () => {
  const tools = getAllTools();
  expect(tools.length).toBeGreaterThan(0);
  for (const tool of tools) {
    const path = '/tools/' + tool.slug + '/';
    for (const query of [path, 'https://xvokit.vercel.app' + path + '?source=share#preview']) {
      expect(searchTools(query, 1)[0]?.slug, query).toBe(tool.slug);
    }
  }
});

test.each([
  ['PDF   merge', 'pdf-merge'],
  ['photo resize', 'image-resize'],
  ['word count', 'word-counter'],
  ['json format', 'json-formatter'],
  ['pdf compress', 'pdf-compress'],
])('%s puts the intended tool first', (query, slug) => {
  expect(searchTools(query, 1)[0]?.slug).toBe(slug);
});

test('unrecognized paths do not fall back to unrelated tools', () => {
  expect(searchTools('/tools/unknown-tool/')).toEqual([]);
  expect(searchTools('/tools/pdf-merge/', 0)).toEqual([]);
});
