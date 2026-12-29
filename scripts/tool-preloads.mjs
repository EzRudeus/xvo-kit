import fs from 'node:fs';
import path from 'node:path';
import { parseAst, transformWithEsbuild } from 'vite';

// Inspect the same batch declarations as the registry, without running tool code.
export async function toolPreloads(root, manifest) {
  const tools = path.join(root, 'src/tools');
  const links = new Map();
  for (const category of fs.readdirSync(tools, {withFileTypes: true})) {
    if (!category.isDirectory()) continue;
    const dir = path.join(tools, category.name);
    for (const file of fs.readdirSync(dir).filter(name => /^batch-m.*\.ts$/.test(name))) {
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const {code} = await transformWithEsbuild(source, file, {loader:'ts'});
      const loaders = new Map();
      function visit(node) {
        if (!node || typeof node !== 'object') return;
        if (node.type === 'VariableDeclarator') loaders.set(node.id.name, node.init);
        if (node.type === 'ObjectExpression') {
          const field = key => node.properties.find(p => p.key?.name === key)?.value;
          const slug = field('slug')?.value;
          const load = field('load');
          const body = (loaders.get(load?.name) ?? load)?.body;
          // Some batches adapt a named export with import(...).then(...).
          const target = (body?.callee?.object ?? body)?.source?.value;
          if (slug && target) {
            const id = path.posix.join('src/tools', category.name, target);
            // Vite may promote a dynamic entry to a shared chunk when an exporter imports it.
            const entry = manifest[id + '.tsx'] ?? manifest[id + '.ts'] ??
              Object.values(manifest).find(chunk => chunk.name === path.posix.basename(id) &&
                chunk.file.endsWith('.js') && chunk.isDynamicEntry);
            if (entry) links.set('/tools/' + slug + '/', preloadTags(entry, manifest));
          }
        }
        Object.values(node).forEach(visit);
      }
      visit(parseAst(code));
    }
  }
  return links;
}

function preloadTags(entry, manifest) {
  const files = new Set();
  function collect(chunk) {
    if (!chunk || chunk.isEntry || files.has(chunk.file)) return;
    files.add(chunk.file);
    chunk.imports?.forEach(dep => collect(manifest[dep]));
  }
  collect(entry);
  return [...files].map(name => '<link rel="modulepreload" crossorigin href="/' + name + '" />').join('\n    ');
}
