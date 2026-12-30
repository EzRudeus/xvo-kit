import { expect, it, vi } from 'vitest';
import type { ToolDefinition } from '../../src/types/tool';
import { cachedTool, loadTool, prepareTool } from '../../src/tools/tool-loader';

function tool(load: ToolDefinition['load']): ToolDefinition {
  return { slug: 'audio-inspector', category: 'media', milestone: 'M10.1', keywords: [], load };
}

it('shares the in-flight loader and reuses a ready component for the same batch', async () => {
  const component = () => null;
  const load = vi.fn(async () => ({ default: component }));
  const first = tool(load);
  const second = { ...first, slug: 'audio-trimmer' };
  prepareTool(first, false);
  await Promise.all([loadTool(first), loadTool(second)]);
  await loadTool(second);
  expect(load).toHaveBeenCalledTimes(1);
  expect(cachedTool(second)).toBe(component);
  expect(cachedTool(tool(async () => ({ default: component })))).toBeNull();
});

it('allows retry after a failed import', async () => {
  const component = () => null;
  const entry = tool(vi.fn(async () => ({ default: component })).mockRejectedValueOnce(new Error('offline')));
  await expect(loadTool(entry)).rejects.toThrow('offline');
  expect(cachedTool(entry)).toBeNull();
  await loadTool(entry);
  expect(cachedTool(entry)).toBe(component);
});
