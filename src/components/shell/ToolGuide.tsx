import { useT } from '../../i18n';
import { getCategoryMeta, getRelatedTools, getToolBySlug } from '../../tools/registry';
import type { ToolDefinition } from '../../types/tool';
import './guide.css';

const guides: Record<string, {title: string; steps: string[][]}> = {
  'passport-photo-maker': {
    title: 'How to make a passport photo',
    steps: [
      ['Choose your size', 'Open a front-facing portrait. Match the photo dimensions to the requirements on your application.'],
      ['Frame your face', 'Center your face in the crop and leave space above your head. Check the background in the preview.'],
      ['Save or print', 'Download one photo for a digital form or save the PDF sheet. Print at actual size to keep the dimensions correct.']
    ]
  },
  'gradient-generator': {
    title: 'How to create a CSS gradient',
    steps: [
      ['Choose a shape', 'Use linear for a straight blend, radial for a soft center or conic for a color wheel.'],
      ['Balance the colors', 'Set the colors and stop positions. Adjust the angle for linear or conic gradients.'],
      ['Use your gradient', 'Copy the CSS into your stylesheet or choose Export PNG for a flat image.']
    ]
  }
};

const popular = ['photo-editor','pdf-editor','screenshot-studio','image-compress','pdf-merge','pdf-compress','password-generator','word-counter','video-trim','image-resize'];

export function ToolGuide({tool,onNavigate}: {tool: ToolDefinition; onNavigate: (path: string) => void}) {
  const { t, locale, toolMeta } = useT();
  const en = locale === 'en';
  const category = t('categories.' + tool.category + '.name');
  const meta = toolMeta(tool.slug);
  const guide = en && guides[tool.slug] || undefined;
  const related = getRelatedTools(tool,12).map(item => item.slug);
  const picks = popular.filter(slug => slug !== tool.slug && !related.includes(slug) && getToolBySlug(slug)).slice(0,8);
  const formats = tool.accepts?.extensions?.join(', ');
  const steps = guide?.steps ?? [1,2,3].map(n => [
    t('toolShell.step'+n+'Title').replace(/^\d+\.\s*/, ''),
    n===1 && formats && en ? 'Choose a supported file ('+formats+').' : t('toolShell.step'+n+'Desc')
  ]);
  const chips = (slugs:string[]) => slugs.map(slug => (
    <button data-tool={slug} key={slug} type="button" onClick={()=>onNavigate('/tools/'+slug+'/')}>{toolMeta(slug).name}</button>
  ));
  return <div className="kit-guide">
    <section aria-labelledby="how-to-use-heading">
      <small>{category} · XVOKIT</small>
      <h2 id="how-to-use-heading">{guide?.title ?? t('toolShell.howToUseHeading')+' '+meta.name}</h2>
      <p>{meta.shortDesc}</p>
      <ol>{steps.map(([heading,body],i)=><li key={i}>
        <span aria-hidden style={{background:getCategoryMeta(tool.category).accentVar}}>{i+1}</span>
        <h3>{heading}</h3><p>{body}</p>
      </li>)}</ol>
      {en && tool.keywords.length>0 && <p className="guide-topics"><strong>Also useful for</strong> · {tool.keywords.slice(0,6).join(' · ')}</p>}
      {en && <ul><li>No account required</li><li>Runs in your browser</li><li>Free to use</li></ul>}
    </section>
    <section id="related-tools" aria-labelledby="related-tools-heading">
      <h2 id="related-tools-heading">{t('toolShell.relatedHeading')}</h2>
      <div>{chips(related)}<button type="button" onClick={()=>onNavigate('/'+tool.category+'/')}>{en?'All '+category+' tools':category} →</button></div>
    </section>
    {picks.length>0 && <section><h2>{en?'Popular tools':t('home.popularHeading')}</h2><div>{chips(picks)}</div></section>}
  </div>;
}
