import { lazy, Suspense, type CSSProperties } from 'react';
import { ArrowRight, ArrowLeft, Layers, Columns2, NotebookPen, PenTool, ArrowLeftRight } from 'lucide-react';
import './space.css';
import './catalog.css';
const Desk = lazy(() => import('./Desk'));
const Flow = lazy(() => import('./Flow'));
const Pad = lazy(() => import('./Pad'));
const Transfer = lazy(() => import('./Transfer'));
export const spaces = {
  desk: ['Tool desk', 'Use tools side by side. Share a layout without sharing your files.', Columns2, 'mint'],
  flow: ['XVO Flow', 'Resize, convert and compress a batch of images.', Layers, 'mint'],
  notes: ['Notes', 'Write a quick note or collect pasted snippets.', NotebookPen, 'yellow'],
  whiteboard: ['Whiteboard', 'Sketch an idea and export it as a PNG.', PenTool, 'lavender'],
  transfer: ['Transfer', 'Pair two devices to send a file over Wi-Fi.', ArrowLeftRight, 'sky'],
} as const;
type Params = { navigate: (path: string) => void };
export function Art({ id, variant = 0, slug = '' }: { id: string; variant?: number; slug?: string }) {
  const paper = '#fcfbf1',
    dark = '#152723';
  return (
    <div className="kit-art" aria-hidden>
      <svg
        viewBox="0 0 220 120"
        fill="none"
        stroke={dark}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {slug.includes('compress') ? (
          <g>
            <rect x="30" y="20" width="67" height="84" rx="6" fill={dark} />
            <rect x="142" y="51" width="47" height="53" rx="5" fill={dark} />
            <path d="M107 76h24l-8-8m8 8-8 8" stroke="currentColor" />
            <text fill={paper} stroke="none" x="40" y="90" fontSize="12">
              4.2 MB
            </text>
            <text fill={paper} stroke="none" x="147" y="91" fontSize="10">
              980 KB
            </text>
          </g>
        ) : slug === 'screenshot-studio' ? (
          <g>
            <rect x="35" y="14" width="150" height="92" rx="8" fill="currentColor" />
            <rect x="48" y="26" width="124" height="68" rx="4" fill={dark} />
            <path d="M57 36h1m6 0h1m6 0h1M61 51h75m-75 10h54m-54 10h85" stroke={paper} />
          </g>
        ) : slug === 'pdf-editor' ? (
          <g>
            <rect x="43" y="17" width="134" height="86" rx="5" fill={paper} />
            <path d="M60 75h99M60 86h35M60 62q20-41 29-9t25-4 13 5 33-15" />
          </g>
        ) : slug === 'csv-studio' ? (
          <g>
            <rect x="38" y="20" width="144" height="80" rx="4" fill={dark} />
            <path d="M42 34h136" stroke="currentColor" strokeWidth="18" />
            <path
              stroke={paper}
              d="M52 56h28m10 0h28m10 0h40M52 71h20m18 0h28m10 0h32M52 86h26m12 0h18m20 0h40"
            />
          </g>
        ) : slug === 'gradient-generator' ? (
          <g>
            {Array.from({ length: 32 }, (_, i) => (
              <rect
                key={i}
                x={38 + i * 4.5}
                y="23"
                width="5"
                height="74"
                stroke="none"
                fill={'hsl(' + (35 - i * 4.5) + ' 64% 72%)'}
              />
            ))}
          </g>
        ) : variant === 1 ? (
          <g>
            {[0, 1, 2].map((n) => (
              <g key={n} transform={'translate(' + (42 + n * 47) + ' ' + (n === 1 ? 18 : 32) + ')'}>
                <rect width="42" height="62" fill={n === 1 ? 'currentColor' : dark} rx="5" />
                <path stroke={paper} d="M10 16h22m-22 8h15m-15 8h19" />
              </g>
            ))}
          </g>
        ) : variant === 2 ? (
          <g transform="rotate(-8 110 60)">
            <rect x="72" y="22" width="76" height="76" fill="currentColor" rx="12" />
            <path d="M88 46h44M88 60h27M88 74h36" />
          </g>
        ) : id === 'flow' || id === 'images' ? (
          <g>
            <rect
              x="39"
              y="28"
              width="112"
              height="80"
              rx="7"
              fill="currentColor"
              transform="rotate(-9 90 60)"
            />
            <rect x="56" y="17" width="112" height="79" rx="6" fill={paper} />
            <circle cx="137" cy="38" r="11" fill="currentColor" />
            <path d="M63 80l32-38 25 31 13-14 28 28H63Z" fill={dark} />
            <path d="M101 87l19-14 13-14 28 28" stroke={paper} />
            <rect x="145" y="71" width="42" height="32" rx="6" fill="currentColor" />
            <path d="M155 82h22m-22 10h22m-15-14v8m9 2v8" />
          </g>
        ) : id === 'notes' ? (
          <g transform="rotate(-7 110 60)">
            <rect x="67" y="16" width="91" height="94" rx="6" fill={dark} />
            <rect x="61" y="11" width="91" height="94" rx="6" fill={paper} />
            {[28, 48, 68, 88].map((y) => (
              <path key={y} d={'M55 ' + y + 'h14'} />
            ))}
            <path d="M83 32h42" stroke="currentColor" strokeWidth="11" />
            <path d="M82 32h34m-34 17h53M82 62h42M82 75h28" />
            <path d="M115 94l4-17 53-42 12 14-54 42Z" fill="currentColor" />
            <path d="M119 77l11 14m33-48 11 13" />
          </g>
        ) : id === 'whiteboard' ? (
          <g>
            <path d="M91 79l-14 29m52-29 14 29M110 9v99" />
            <rect x="39" y="17" width="142" height="76" rx="7" fill={paper} />
            <path d="M54 68q36-58 44-15t61-16m-17 4 17-4-2 17" strokeWidth="5" />
            <circle cx="82" cy="48" r="15" stroke="currentColor" strokeWidth="6" />
            <path d="M136 68l25 11-11 3-5 12Z" fill="currentColor" />
          </g>
        ) : id === 'transfer' ? (
          <g>
            <rect x="18" y="23" width="96" height="63" rx="6" fill={paper} />
            <path d="M12 86h107l-7 9H20Z" fill={dark} />
            <rect x="150" y="18" width="47" height="86" rx="8" fill={paper} />
            <path d="M167 25h13m-13 71h13" />
            <path d="M74 56h16l6 7h17v23H74Z" fill="currentColor" transform="translate(-32 -19)" />
            <path d="M98 53h68l-12-10m12 10-12 11" stroke="currentColor" strokeWidth="12" />
            <path d="M98 53h68l-12-10m12 10-12 11" />
          </g>
        ) : id === 'media' ? (
          Array.from({ length: 23 }, (_, i) => (
            <path
              key={i}
              d={'M' + (22 + i * 8) + ' 60v' + (10 + 28 * Math.sin(i * 0.73))}
              stroke="currentColor"
              strokeWidth="5"
            />
          ))
        ) : (
          <g>
            <rect x="45" y="19" width="130" height="82" rx="7" fill={dark} />
            <path d="M57 33h9m6 0h3" stroke="currentColor" />
            <text
              fill={paper}
              stroke="none"
              x="110"
              y="67"
              fontFamily="monospace"
              fontSize="17"
              textAnchor="middle"
            >
              {
                (
                  {
                    pdf: 'SIGN HERE',
                    data: '{ id: 42 }',
                    developer: '/ [a-z]+ /g',
                    business: '$ 1,248.00',
                    text: '# Heading',
                    social: '1:1   9:16',
                    design: '#98E0BA',
                    security: '••••••••',
                    utilities: '128 → 80',
                    files: 'archive.zip',
                  } as Record<string, string>
                )[id]
              }
            </text>
            <path d="M61 82h98" stroke="currentColor" />
          </g>
        )}
      </svg>
    </div>
  );
}
export default function Workspace({ navigate }: Params) {
  return (
    <section className="kit-block">
      <div className="kit-head">
        <h2>Workspace</h2>
        <button onClick={() => navigate('/desk/')}><Columns2 size={16}/> Tool desk</button>
        <button onClick={() => navigate('/all-tools/')}>
          All tools <ArrowRight size={16} />
        </button>
      </div>
      <div className="kit-cards">
        {Object.entries(spaces).filter(([key]) => key !== "desk").map(([key, [name, description, Icon, color]]) => (
          <button
            key={key}
            aria-label={name}
            className="kit-card"
            style={{ '--tone': 'var(--accent-' + color + ')' } as CSSProperties}
            onClick={() => navigate('/' + key + '/')}
          >
            <Art id={key} />
            <span className="kit-info">
              <strong>
                <i>
                  <Icon size={18} />
                </i>
                {name}
              </strong>
              <span>{description}</span>
              <b>
                Open <ArrowRight size={15} />
              </b>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
export function SpacePage({
  name,
  navigate,
  open,
}: Params & { name: keyof typeof spaces; open: (file: File) => void }) {
  const [title, desc, Icon, color] = spaces[name];
  return (
    <div className="kit-page" style={{ '--tone': 'var(--accent-' + color + ')' } as CSSProperties}>
      <button className="kit-return" onClick={() => navigate('/')}>
        <ArrowLeft size={16} /> Workspace
      </button>
      <h1>
        <i>
          <Icon />
        </i>
        {title}
      </h1>
      <p>{desc}</p>
      <div className="space-launch xvo-space" data-space={name}>
        <Suspense fallback={<p>Opening…</p>}>
          {name === 'desk' ? <Desk /> : name === 'flow' ? (
            <Flow open={open} />
          ) : name === 'transfer' ? (
            <Transfer />
          ) : (
            <Pad key={name} board={name === 'whiteboard'} />
          )}
        </Suspense>
      </div>
    </div>
  );
}
