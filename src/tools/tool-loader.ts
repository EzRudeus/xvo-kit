import type { ToolDefinition } from '../types/tool';

type Loader = ToolDefinition['load'];
type Module = Awaited<ReturnType<Loader>>;

// Many tools share a UI bundle. Reuse its component, never the user's input.
const ready = new WeakMap<Loader, Module>();
const pending = new WeakMap<Loader, Promise<Module>>();

export function cachedTool(tool: ToolDefinition) {
  return ready.get(tool.load)?.default ?? null;
}

export function loadTool(tool: ToolDefinition) {
  const key = tool.load;
  const loaded = ready.get(key);
  if (loaded) return Promise.resolve(loaded);
  const existing = pending.get(key);
  if (existing) return existing;
  const request = Promise.resolve().then(() => tool.load()).then(mod => {
    ready.set(key, mod);
    return mod;
  }).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

export function prepareTool(tool?: ToolDefinition, intentOnly = true) {
  if (!tool || ready.has(tool.load)) return;
  const connection = (navigator as Navigator & { connection?: {saveData?: boolean; effectiveType?: string} }).connection;
  if (intentOnly && (connection?.saveData || connection?.effectiveType?.includes('2g'))) return;
  void loadTool(tool).catch(() => { /* An actual open retries and displays any error. */ });
}
