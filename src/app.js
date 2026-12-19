import './style.css';
const tool=[
['image','Images','Image Studio','Batch resize, compress and convert images; save reusable recipes.'],
['merge','PDF','Merge PDFs','Combine files in the order selected.'],
['split','PDF','Extract PDF pages','Select, reorder and export a page range.'],
['json','Data','JSON Studio','Validate, format and minify JSON.'],
['csv','Data','CSV → JSON','Parse quoted CSV into JSON records.'],
['jcsv','Data','JSON → CSV','Convert an array of objects to a spreadsheet.'],
['diff','Text','Text Compare','Inspect inline additions and removals.'],
['case','Text','Case Converter','Convert case and remove duplicate lines.'],
['words','Text','Word Counter','Count words, lines and characters.'],
['qr','Utilities','QR Generator','Create downloadable PNG QR codes.'],
['contrast','Design','Contrast Checker','Check readable color pairs against WCAG ratios.'],
['zip','Files','ZIP Builder','Pack multiple files into a single archive.'],
['hash','Files','SHA-256 Checksum','Create local file checksums.']
].map(([id,group,name,desc])=>({id,group,name,desc}));
const $=(s)=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('xvo:'+key))??fallback}catch{return fallback}};
const put=(key,value)=>{try{localStorage.setItem('xvo:'+key,JSON.stringify(value));return true}catch{return false}};
const fileTools=['image','merge','split','csv','json','jcsv','zip','hash'];
let active='',view='All tools',files=[],staged=[],epoch=0,urls=[];
const heading=(tag,title)=>'<div class="eyebrow">'+tag+'</div><h1>'+title+'</h1>';
const card=t=>'<a class="card" href="#'+t.id+'"><small>'+t.group+'</small><h3>'+t.name+'</h3><p>'+t.desc+'</p></a>';
function nav(){
 $('#nav').innerHTML=['All tools','Favorites','Recent',...new Set(tool.map(t=>t.group))].map(x=>'<button data-view="'+esc(x)+'" '+(!active&&view===x?'aria-current="page"':'')+'>'+esc(x)+'</button>').join('');
}
function drop(){return '<div class="drop" id="drop"><label for="files">Choose or drop local files</label><input id="files" type="file" multiple><p id="filelist"></p></div>'}
function home(){
 const ids=view==='Favorites'?get('favorites',[]):view==='Recent'?get('recent',[]):null;
 const matches=ids?ids.map(id=>tool.find(t=>t.id===id)).filter(Boolean):tool.filter(t=>view==='All tools'||t.group===view);
 return '<section class="hero">'+heading('XVO / TOOL STATION','Your browser toolbox.')+'<p>Edit images, PDFs and everyday files without sending them to a server.</p>'+drop()+'</section><p id="status" class="status" role="status"></p><h2>'+esc(view)+'</h2><div class="grid">'+(matches.map(card).join('')||'<p>No tools here yet.</p>')+'</div>';
}
const value=(id)=>$('#'+id)?.value;
const input=(id,label,type='text',v='')=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" value="'+esc(v)+'">';
const area=(id,label)=>'<label for="'+id+'">'+label+'</label><textarea id="'+id+'"></textarea>';
const select=(id,label,ops)=>'<label for="'+id+'">'+label+'</label><select id="'+id+'">'+ops.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select>';
function controls(id){
 if(id==='image'){let x=get('recipe',{});return '<div class="row">'+input('width','Maximum width (px)','number',x.width??1920)+input('quality','Quality (1–100)','number',x.quality??85)+select('format','Format',[['image/webp','WebP'],['image/jpeg','JPEG'],['image/png','PNG']])+'<button id="save">Save recipe on this device</button></div>';}
 if(id==='split')return input('pages','Page order (e.g. 3,1-2)');
 if(['json','csv','jcsv','diff','case','words','qr'].includes(id))return area('text','Input')+(id==='diff'?area('other','Compare with'):id==='json'?select('mode','Output',[['pretty','Formatted'],['min','Minified']]):id==='case'?select('mode','Transform',[['upper','UPPERCASE'],['lower','lowercase'],['title','Title Case'],['unique','Remove duplicate lines']]):'');
 if(id==='contrast')return '<div class="row">'+input('fg','Foreground','color','#f4f6f8')+input('bg','Background','color','#0b0d10')+'</div>';
 return '';
}
function render(){
 epoch++;urls.forEach(URL.revokeObjectURL);urls=[];active=location.hash.slice(1);let t=tool.find(t=>t.id===active);
 if(!t){active='';files=[];nav();$('#workspace').innerHTML=home();return}
 files=staged;staged=[];put('recent',[active,...get('recent',[]).filter(v=>v!==active)].slice(0,20));nav();
 const f=get('favorites',[]).includes(active);
 $('#workspace').innerHTML='<section class="panel">'+heading(t.group,t.name)+'<p>'+t.desc+'</p><button id="fav" aria-pressed="'+f+'">'+(f?'★ Saved':'☆ Favorite')+'</button>'+(fileTools.includes(active)?drop():'')+controls(active)+'<div class="row"><button class="primary" id="run">Run tool</button></div><p id="status" class="status" role="status"></p><div id="out"></div></section>';
 if(active==='image')$('#format').value=get('recipe',{}).format??'image/webp';listFiles();
}
function listFiles(){if($('#filelist'))$('#filelist').textContent=files.map(f=>f.name).join(' · ')}
function accept(incoming){
 if(!incoming.length)return;
 if(active){files=incoming;listFiles();return}
 const f=incoming[0],n=f.name.toLowerCase();
 const next=incoming.every(x=>x.type.startsWith('image/'))?'image':n.endsWith('.pdf')?(incoming.length>1?'merge':'split'):n.endsWith('.csv')?'csv':n.endsWith('.json')?'json':'zip';
 staged=incoming;location.hash=next;
}
const status=s=>{$('#status').textContent=s};
function link(blob,name,label=name,preview=false){
 const u=URL.createObjectURL(blob);urls.push(u);const a=document.createElement('a');a.href=u;a.download=name;a.textContent=label;const p=document.createElement('p');p.append(a);
 if(preview){const img=document.createElement('img');img.src=u;img.alt=name;p.prepend(img,document.createElement('br'))}$('#out').append(p);
}
function output(s,name='output.txt',type='text/plain'){
 const p=document.createElement('pre');p.textContent=s;$('#out').append(p);link(new Blob([s],{type}),name);
}
async function run(id,fs,args,valid){
 const txt=()=>fs[0]?fs[0].text():Promise.resolve(args.text??'');
 const must=()=>{if(!fs.length)throw Error('Choose a file first.');return fs};
 let result;
 if(id==='json')result=()=>output(JSON.stringify(JSON.parse(args.source),null,args.mode==='min'?0:2),'output.json','application/json');
 if(id==='json')args.source=await txt();
 if(id==='csv'||id==='jcsv'){
  const {default:Papa}=await import('papaparse');const src=await txt();
  if(id==='csv'){const p=Papa.parse(src,{header:true,skipEmptyLines:'greedy'});if(p.errors.length)throw Error(p.errors[0].message);result=()=>output(JSON.stringify(p.data,null,2),'output.json','application/json')}
  else{const a=JSON.parse(src);if(!Array.isArray(a)||!a.length||a.some(v=>!v||typeof v!=='object'||Array.isArray(v)))throw Error('Enter a non-empty array of objects.');const h=[...new Set(a.flatMap(Object.keys))];result=()=>output(Papa.unparse({fields:h,data:a.map(x=>h.map(k=>x[k]))},{escapeFormulae:true}),'output.csv','text/csv')}
 }
 if(id==='case'){let s=args.text;result=()=>output(({upper:()=>s.toUpperCase(),lower:()=>s.toLowerCase(),title:()=>s.toLowerCase().replace(/(?:^|\s)\p{L}/gu,x=>x.toUpperCase()),unique:()=>[...new Set(s.split(/\r?\n/))].join('\n')})[args.mode]())}
 if(id==='words'){let s=args.text;result=()=>output('Words: '+(s.match(/\S+/gu)?.length??0)+'\nCharacters: '+[...s].length+'\nLines: '+(s?s.split(/\r?\n/).length:0))}
 if(id==='diff'){
  if(args.text.length+args.other.length>100000)throw Error('Use up to 100,000 characters for text comparison.');
  const {diffLines}=await import('diff');const d=diffLines(args.text,args.other,{timeout:1500});if(!d)throw Error('Comparison took too long; use a smaller input.');
  result=()=>output(d.map(o=>(o.added?'+ ':o.removed?'− ':'  ')+o.value.replace(/\n(?=.)/g,'\n'+(o.added?'+ ':o.removed?'− ':'  '))).join(''));
 }
 if(id==='contrast'){
  const {contrast}=await import('./logic.js');let n=contrast(args.fg,args.bg);result=()=>output(n.toFixed(2)+':1\nAA normal text: '+(n>=4.5?'Pass':'Fail')+'\nAA large text: '+(n>=3?'Pass':'Fail')+'\nAAA normal text: '+(n>=7?'Pass':'Fail'))}
 if(id==='qr'){
  if(!args.text.trim())throw Error('Enter text or a link first.');const {default:QR}=await import('qrcode');const canvas=await QR.toCanvas(document.createElement('canvas'),args.text,{width:420,margin:4});const blob=await new Promise(r=>canvas.toBlob(r));result=()=>link(blob,'xvo-qr.png','Download QR code',true);
 }
 if(id==='zip'){const {default:JSZip}=await import('jszip');const z=new JSZip();must().forEach((f,i)=>z.file(String(i+1)+'-'+f.name.replace(/[/\\]/g,'_'),f));const b=await z.generateAsync({type:'blob'});result=()=>link(b,'xvo-files.zip')}
 if(id==='hash'){const hashes=[];for(const f of must()){const b=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());hashes.push(Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')+'  '+f.name)}result=()=>output(hashes.join('\n'),'checksums.sha256')}
 if(id==='merge'||id==='split'){
  const {PDFDocument}=await import('pdf-lib');const {pageRange}=await import('./logic.js');const target=await PDFDocument.create();const sources=must();
  if(id==='split'&&sources.length!==1)throw Error('Choose exactly one PDF to extract pages.');
  for(const file of sources){const doc=await PDFDocument.load(await file.arrayBuffer());const pages=id==='split'?pageRange(args.pages,doc.getPageCount()):doc.getPageIndices();(await target.copyPages(doc,pages)).forEach(p=>target.addPage(p))}
  const b=await target.save();result=()=>link(new Blob([b],{type:'application/pdf'}),'xvo-'+id+'.pdf');
 }
 if(id==='image'){
  must();const width=Number(args.width),quality=Number(args.quality)/100;
  if(!Number.isInteger(width)||width<1||width>10000||quality<.01||quality>1||!Number.isFinite(quality))throw Error('Set maximum width from 1–10,000 and quality from 1–100.');
  const images=[];const errors=[];
  for(const f of fs){
   try{
    if(!valid())return;
    const im=await createImageBitmap(f);const c=document.createElement('canvas');const scale=Math.min(1,width/im.width,Math.sqrt(32000000/(im.width*im.height)));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const ctx=c.getContext('2d');
    if(args.format==='image/jpeg'){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height)}
    ctx.drawImage(im,0,0,c.width,c.height);im.close();const b=await new Promise(r=>c.toBlob(r,args.format,quality));
    if(!b||b.type!==args.format)throw Error('Output format unsupported');images.push([b,f.name.replace(/\.[^.]+$/,'')+'.'+({'image/webp':'webp','image/jpeg':'jpg','image/png':'png'})[b.type],c.width+'×'+c.height]);c.width=c.height=0;
   }catch(e){errors.push(f.name+': '+e.message)}
  }
  if(!images.length)throw Error(errors.join('; '));
  result=()=>{images.forEach(([b,n,d])=>link(b,n,n+' · '+d));if(errors.length){const p=document.createElement('p');p.textContent=errors.join('; ');$('#out').append(p)}};
 }
 if(valid())result?.();
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.view){view=b.dataset.view;if(active)location.hash='home';else render()}
 if(b.id==='searchButton')openSearch();
 if(b.id==='fav'){let f=get('favorites',[]);let saved=f.includes(active);if(put('favorites',saved?f.filter(x=>x!==active):[...f,active])){b.textContent=saved?'☆ Favorite':'★ Saved';b.setAttribute('aria-pressed',String(!saved))}else status('Browser storage is unavailable.')}
 if(b.id==='save')status(put('recipe',{width:value('width'),quality:value('quality'),format:value('format')})?'Recipe saved locally.':'Browser storage is unavailable.');
 if(b.id==='run'){
  const token=epoch,id=active; b.disabled=true;status('Working…');urls.forEach(URL.revokeObjectURL);urls=[];$('#out').replaceChildren();
  const args=Object.fromEntries(['width','quality','format','pages','text','other','mode','fg','bg'].map(k=>[k,value(k)]));const valid=()=>token===epoch;
  try{await run(id,[...files],args,valid);if(valid())status('Done.')}catch(err){if(valid())status(err.message??'Could not process this input.')}finally{if(valid())b.disabled=false}
 }
});
document.addEventListener('change',e=>{if(e.target.id==='files')accept([...e.target.files])});
for(const name of ['dragover','dragleave','drop'])document.addEventListener(name,e=>{let d=e.target.closest?.('#drop');if(!d&&name!=='drop')return;if(!e.dataTransfer?.types.includes('Files'))return;e.preventDefault();if(!d)return;d.classList.toggle('over',name==='dragover');if(name==='drop')accept([...e.dataTransfer.files])});
document.addEventListener('paste',e=>{if((!active||fileTools.includes(active))&&e.clipboardData.files.length){e.preventDefault();accept([...e.clipboardData.files]);}});
function search(){const q=$('#query').value.toLowerCase().trim();const matches=tool.filter(t=>[t.name,t.group,t.desc].join(' ').toLowerCase().includes(q));$('#matches').innerHTML=matches.map(t=>'<a href="#'+t.id+'">'+t.name+'</a>').join('')||'<p>No matches.</p>';}
function openSearch(){if(!$('#search').open)$('#search').showModal();$('#query').value='';search();$('#query').focus()}
$('#query').addEventListener('input',search);
$('#query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#matches a')?.click()}});
$('#matches').addEventListener('click',e=>{if(e.target.closest('a'))$('#search').close()});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch()}});
window.addEventListener('hashchange',render);render();
