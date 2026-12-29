import { ArrowRight, Asterisk, Binary, Clock, CloudOff, Eye, FileLock, Fingerprint, Hash, KeyRound, Lock, ScanText, ShieldCheck, UserRoundX, VenetianMask, WandSparkles } from 'lucide-react';
import { useT } from '../i18n';
import type { ToolDefinition } from '../types/tool';
import './privacy-feature.css';

const featured = [
  ['password-generator', Asterisk, 'Password Generator', 'Create strong passwords and check entropy'],
  ['text-redactor', ScanText, 'Text Redactor', 'Mask email addresses, phone numbers and cards'],
  ['passphrase-generator', VenetianMask, 'Passphrase Generator', 'Build a memorable phrase from random words'],
  ['random-string', Binary, 'Random String Generator', 'Choose a character set and length'],
  ['secret-generator', KeyRound, 'Secret Key Generator', 'Generate keys in hex or Base64'],
  ['exif-viewer', Eye, 'EXIF Viewer', 'Check camera details and location data'],
  ['exif-remover', WandSparkles, 'EXIF Remover', 'Strip metadata from photos'],
  ['jwt-inspect', Fingerprint, 'Token Inspector', 'Read JWT claims and check expiry'],
] as const;
const benefits = [
  [CloudOff, 'No uploads', 'These tools read your files inside this tab.'],
  [UserRoundX, 'No account', 'Open a tool and start without signing in.'],
  [Lock, 'Private by default', 'File history stays off until you enable it.'],
  [Clock, 'Works offline', 'Use the tools after this browser saves the app.'],
] as const;

export function PrivacyFeature({ tools, order, navigate }: {
  tools: ToolDefinition[];
  order: number;
  navigate: (path: string) => void;
}) {
  const { toolMeta, locale } = useT();
  const row = (tool: ToolDefinition, Icon: typeof ShieldCheck, title?: string, description?: string) => {
    const meta = toolMeta(tool.slug);
    return <button key={tool.slug} data-tool={tool.slug}
      onClick={() => navigate('/tools/' + tool.slug + '/')}>
      <Icon size={17} aria-hidden />
      <span><strong>{locale === 'en' && title || meta.name}</strong><small>{locale === 'en' && description || meta.shortDesc}</small></span>
      <ArrowRight size={16} aria-hidden />
    </button>;
  };
  const extra = tools.filter(tool => !featured.some(([slug]) => slug === tool.slug));
  return <section id="group-security" className="privacy-feature" aria-labelledby="privacy-title">
    <div className="privacy-copy">
      <div><span>{order}</span> Privacy</div>
      <h2 id="privacy-title">Your files are<br/>processed<br/><mark>locally.</mark></h2>
      <div className="privacy-benefits">
        {benefits.map(([Icon,title,text]) => <div key={title}>
          <Icon size={18} aria-hidden/><span><strong>{title}</strong>{text}</span>
        </div>)}
      </div>
      <button onClick={() => navigate('/privacy/')}>How it works <ArrowRight size={16}/></button>
    </div>
    <div className="privacy-links">
      <button className="privacy-index" onClick={() => navigate('/security/')}>Privacy tools · {tools.length} <ArrowRight size={15}/></button>
      {featured.map(([slug,Icon,title,description]) => {
        const tool = tools.find(item => item.slug === slug);
        return tool && row(tool,Icon,title,description);
      })}
      {extra.length > 0 && <details><summary>More security tools ({extra.length})</summary>
        {extra.map(tool => row(tool,tool.slug.includes('hash') ? Hash : FileLock))}
      </details>}
    </div>
  </section>;
}
