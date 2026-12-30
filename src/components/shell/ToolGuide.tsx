import { useT } from '../../i18n';
import { getCategoryMeta, getRelatedTools, getToolBySlug } from '../../tools/registry';
import type { ToolDefinition } from '../../types/tool';
import './guide.css';

const guides: Record<string, {title: string; steps: string[][]}> = {
  'monthly-expenses': {
    title: 'Build a monthly spending report',
    steps: [
      ['Set a plan','Choose a month and currency. Enter income, budget and a savings goal.'],
      ['Review spending','Add expenses and recurring bills. Check the category breakdown and due dates.'],
      ['Keep a copy','Export your monthly PDF or annual CSV. Save a backup before clearing site data.']
    ]
  },
  'sql-sandbox': {
    title: 'Explore a local table with SQL',
    steps: [
      ['Start with data','Import a CSV or JSON file, or run the example to see a result table.'],
      ['Inspect relationships','Check the schema and declared foreign keys. Use the exact table names in a SELECT query.'],
      ['Keep the results','Download a result as CSV. Save the query separately if you want to run it again.']
    ]
  },
  'xlsx-to-pdf': {
    title: 'Prepare a spreadsheet for printing',
    steps: [
      ['Check cells','Open the workbook and compare the displayed values with your source sheet.'],
      ['Plan page breaks','Set a break after the last row of each section and inspect the preview.'],
      ['Check the PDF','Download and check the first and last pages before printing.']
    ]
  },
  'pdf-editor': {
    title: 'Reorder and annotate a PDF',
    steps: [
      ['Choose a page','Open the document and select a thumbnail to jump to the page.'],
      ['Move pages','Drag a thumbnail to its new position. Check annotations after reordering.'],
      ['Review the result','Save a copy and check the page order in a PDF reader.']
    ]
  },
  'photo-editor': {
    title: 'Compare edits before saving a photo',
    steps: [
      ['Open a photo','Choose an image and check its orientation.'],
      ['Try adjustments','Apply a preset or drag a slider. Undo an adjustment to compare with the previous look.'],
      ['Keep the original','Save the edited photo with a new filename.']
    ]
  },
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
  const nextSteps: Record<string,string[]> = {
    'photo-editor':['image-resize','image-compress','passport-photo-maker'],
    'pdf-editor':['pdf-compress','pdf-merge'],
    'xlsx-to-pdf':['pdf-editor','pdf-compress'],
    'sql-sandbox':['csv-viewer','json-formatter'],
    'monthly-expenses':['expense-report','xlsx-to-pdf']
  };
  const related = Array.from(new Set([...(nextSteps[tool.slug] ?? []), ...getRelatedTools(tool,12).map(item=>item.slug)])).filter(getToolBySlug).slice(0,12);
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
