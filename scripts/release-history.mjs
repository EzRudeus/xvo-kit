import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The first mainline release after this revision is 1.0.0.
const base = '0da9b940da92e817fa2c186d26d8ae24633fee03';
const repo = 'https://github.com/EzRudeus/xvo-kit';
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function releaseHistory(root, env = process.env) {
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      timeout: 45000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  if (git('rev-parse', '--is-shallow-repository') === 'true' && env.VERCEL) {
    git('fetch', '--unshallow', '--no-tags', repo + '.git', 'main');
  }
  const sha = git('rev-parse', 'HEAD');
  const first = git('rev-list', '--first-parent', '--reverse', base + '..HEAD').split('\n')[0];
  if (!first) return { version: '1.0.0', sha, changes: [] };
  const count = Number(git('rev-list', '--count', first + '..HEAD'));
  // 1.0.23 was the last patch before the Tool desk release.
  const versionAt = n => n < 25 ? '1.0.' + n : '1.1.' + (n - 25);
  const pr = env.VERCEL_GIT_PULL_REQUEST_ID || env.PR_NUMBER;
  const suffix = /^[1-9]\d*$/.test(pr || '') ? '-pr.' + pr : '';
  const changes = git('log', '--topo-order', '--max-count=5', '--format=%H%x09%cs%x09%s', first + '..HEAD')
    .split('\n')
    .filter(Boolean)
    .map((line, i) => {
      const [hash, date, ...title] = line.split('\t');
      const subject = title.join(' ');
      const pull = subject.match(/(?:Merge (?:pull request )?#|\(#)(\d+)/i)?.[1];
      const descriptions = {
        '72fb737':
          'Drag the divider all the way to either edge. The handle stays reachable, and the preview uses the available space.',
        '2e7c201':
          'Start a comparison drag anywhere on the image. The compressor panels line up and selected controls have a simpler appearance.',
        bc77f30:
          'The spreadsheet editor, workbook preview and PDF preview now share aligned edges so you can compare page breaks before printing.',
        '7e88d9d':
          'Move gradient stops, try six presets and export a PNG. Notifications now pause while you hover or focus them.',
        8933874:
          'Tool guides and related links adapt to smaller screens. The updated XV mark identifies the dashboard.',
      };
      const details =
        descriptions[hash.slice(0, 7)] ||
        git('show', '-s', '--format=%b', hash)
          .split('\n')
          .filter((line) => line.trim() && !/^[\w-]+-by:/i.test(line))
          .join('\n') ||
        git('diff-tree', '--shortstat', '-r', hash + '^1', hash);
      return { details, version: versionAt(count - i) + (i === 0 ? suffix : ''), hash, date, subject, pull };
    });
  return { version: versionAt(count) + suffix, sha, changes };
}

export function writeRelease(root, dist) {
  const release = releaseHistory(root);
  const rows = release.changes
    .map(
      (item) =>
        `<article class="change"><time>${item.date}</time><div><strong>v${item.version}</strong><h2>${escape(item.subject)}</h2><p>${escape(item.details)}</p></div><a href="${repo}/${item.pull ? 'pull/' + item.pull : 'commit/' + item.hash}">${item.pull ? 'PR #' + item.pull : item.hash.slice(0, 7)} ↗</a></article>`,
    )
    .join('');
  const file = join(dist, 'changelog.html');
  const html = readFileSync(join(root, 'public', 'changelog.html'), 'utf8')
    .replace('<!--history-->', () => rows)
    .replace('<!--current-->1.0.0', release.version);
  writeFileSync(file, html);
  writeFileSync(join(dist, 'version.json'), JSON.stringify(release));
  console.log('XVOKIT release', release.version, release.sha.slice(0, 7));
}
