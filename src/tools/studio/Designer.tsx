import { useRef, useEffect, useState } from 'react';
import type { ToolComponentProps } from '../../types/tool';
import { Studio, download, useHistory } from './common';
const presets: Record<string, string[]> = {
  'resume-builder': [
    'Alex Morgan',
    'Product designer',
    'alex@example.com',
    'Experience',
    'Product designer · 2022–present\nDesigned accessible interfaces for mobile and web.',
    'Education',
    'Bachelor of Design',
    'Skills',
    'Prototyping, research, visual design',
  ],
  'certificate-maker': [
    'Certificate of achievement',
    'Presented to',
    'Alex Morgan',
    'For completing the design workshop',
    'Studio Academy',
    'December 2026',
  ],
  'brand-kit': ['North Studio', 'Design for everyday life'],
  'social-templates': ['Workshop', 'Learn to draw', 'Saturday · 11 AM', 'Reserve your seat'],
};
export default function Designer({ tool: { slug } }: ToolComponentProps) {
  const resume = slug === 'resume-builder',
    brand = slug === 'brand-kit',
    social = slug === 'social-templates';
  const labels = resume
    ? [
        'Name',
        'Role',
        'Contact',
        'Section one',
        'Experience',
        'Section two',
        'Education',
        'Section three',
        'Skills',
      ]
    : brand
      ? ['Brand name', 'Tagline']
      : social
        ? ['Label', 'Headline', 'Details', 'Call to action']
        : ['Title', 'Introduction', 'Recipient', 'Achievement', 'Issuer', 'Date'];
  const initial = {
    lines: presets[slug],
    font: 'Arial',
    accent: '#126b55',
    paper: '#f9f6ed',
    ink: '#142c27',
    size: social ? 'Square' : 'Landscape',
  };
  const { value: v, change, actions } = useHistory(initial);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState(social ? 'PNG' : 'PDF'),
    [error, fail] = useState('');
  const width = resume ? 1240 : social ? 1080 : 1754,
    height = resume ? 1754 : social ? (v.size === 'Story' ? 1920 : v.size === 'Square' ? 1080 : 608) : 1240;
  useEffect(() => {
    const c = canvas.current!.getContext('2d')!;
    c.fillStyle = v.paper;
    c.fillRect(0, 0, width, height);
    c.fillStyle = v.accent;
    c.fillRect(0, 0, width, 28);
    if (!resume && !social) {
      c.strokeStyle = v.accent;
      c.lineWidth = 4;
      c.strokeRect(50, 60, width - 100, height - 110);
    }
    const center = !resume && !brand;
    c.textAlign = center ? 'center' : 'start';
    c.textBaseline = 'top';
    let y = resume ? 94 : brand ? 160 : social ? height * 0.17 : 160;
    for (const [i, line] of v.lines.entries()) {
      const heading = resume
        ? i === 0 || [3, 5, 7].includes(i)
        : brand
          ? i === 0
          : social
            ? i === 1
            : i === 2;
      const size = resume
        ? i === 0
          ? 72
          : heading
            ? 40
            : 31
        : brand
          ? heading
            ? 105
            : 48
          : social
            ? heading
              ? Math.min(88, height * 0.11)
              : 36
            : i === 0
              ? 69
              : heading
                ? 98
                : 42;
      c.font = (heading ? 'bold ' : '') + size + 'px ' + v.font;
      c.fillStyle = heading ? v.accent : v.ink;
      if (resume && heading && i) y += 28;
      for (const para of line.split('\n')) {
        let row = '';
        for (const word of para.split(' ')) {
          if (row && c.measureText(row + ' ' + word).width > width - 192) {
            c.fillText(row, center ? width / 2 : 96, y, width - 192);
            y += size * 1.28;
            row = '';
          }
          row += (row ? ' ' : '') + word;
        }
        c.fillText(row, center ? width / 2 : 96, y, width - 192);
        y += size * 1.28;
      }
      y += resume ? 18 : social ? height * 0.045 : 50;
    }
    if (brand) {
      c.font = '44px ' + v.font;
      c.fillStyle = v.ink;
      c.fillText(v.font + '   /   Aa Bb Cc 123', 96, y);
      y += 110;
      [v.accent, v.paper, v.ink].forEach((color, i) => {
        const x = 96 + i * 520;
        c.fillStyle = color;
        c.fillRect(x, y, 480, 220);
        c.strokeStyle = v.ink;
        c.lineWidth = 2;
        c.strokeRect(x, y, 480, 220);
        c.fillStyle = v.ink;
        c.fillText(color, x, y + 255);
      });
      y += 340;
    }
    fail(y > height - 30 ? 'Content is too long. Shorten the text before downloading.' : '');
  }, [v, width, height]);
  async function save() {
    const image = canvas.current!;
    if (format === 'JSON') return download(JSON.stringify(v, null, 2), slug + '.json', 'application/json');
    if (format === 'PNG')
      return image.toBlob((blob) => {
        if (blob) download(blob, slug + '.png', 'image/png');
      });
    const { PDFDocument, PageSizes } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    const page = pdf.addPage(
      social ? [width / 2, height / 2] : resume ? PageSizes.A4 : [PageSizes.A4[1], PageSizes.A4[0]],
    );
    page.drawImage(await pdf.embedPng(image.toDataURL()), { x: 0, y: 0, ...page.getSize() });
    download(new Uint8Array(await pdf.save()), slug + '.pdf', 'application/pdf');
  }
  return (
    <Studio
      actions={actions}
      preview={
        <>
          <canvas
            aria-label="Design preview"
            ref={canvas}
            width={width}
            height={height}
            style={{ width: '100%', height: 'auto' }}
          />
          {error && <p role="alert">{error}</p>}
          <div className="studio-actions">
            <select
              aria-label="Format"
              style={{ width: 'auto' }}
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option>PDF</option>
              <option>PNG</option>
              <option>JSON</option>
            </select>
            <button className="primary" disabled={!!error} onClick={save}>
              Download {format}
            </button>
          </div>
        </>
      }
    >
      {social && (
        <label>
          Post size
          <select value={v.size} onChange={(e) => change({ ...v, size: e.target.value })}>
            <option>Square</option>
            <option>Story</option>
            <option>Landscape</option>
          </select>
        </label>
      )}
      {labels.map((label, i) => (
        <label key={i}>
          {label}
          <textarea
            rows={resume && i === 4 ? 4 : 1}
            value={v.lines[i]}
            onChange={(e) => change({ ...v, lines: v.lines.map((a, j) => (i === j ? e.target.value : a)) })}
          />
        </label>
      ))}
      <label>
        Typeface
        <select value={v.font} onChange={(e) => change({ ...v, font: e.target.value })}>
          <option>Arial</option>
          <option>Georgia</option>
          <option>monospace</option>
        </select>
      </label>
      <div className="studio-summary">
        {(['accent', 'paper', 'ink'] as const).map((key) => (
          <label key={key}>
            {key}
            <input type="color" value={v[key]} onChange={(e) => change({ ...v, [key]: e.target.value })} />
          </label>
        ))}
      </div>
    </Studio>
  );
}
