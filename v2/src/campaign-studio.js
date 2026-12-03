import {React as R} from '../vendor/engine.js';
import {compose,signSVG} from './scene.js?v=frame1';
import {newDocument,normalizeDocument,uid} from './model.js';
import {applyDecoration,applyLayout,atFormat,landscape,messageDesign,offerDesign} from './campaign-layout.js';
import {christmas} from './campaign.js';
import {templates,unpackTemplate,packLayout,saveTemplate,deleteTemplate,sharedLibrary,sharedTemplate,publishTemplate,unpublishTemplate} from './template-library.js?v=library3';
import {verifyAssets,thumbnailURL} from './storage.js';

const h=R.createElement;
const btn=(label,action,props={})=>h('button',{type:'button',className:'button',onClick:action,...props},label);
function Modal({title,close,children,designer=false}) {
  const ref=R.useRef(null);
  R.useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close();},[]);
  return h('dialog',{ref,className:designer?'campaign-designer':'dialog wide campaign-picker','aria-label':title,
    onCancel:e=>{if(e.target===ref.current){e.preventDefault();close();}}},
    h('header',{className:'dialog-head'},h('h2',null,title),btn('Stäng',close)),children);
}
function Preview({doc,files,font}) {
  const src=R.useMemo(()=>thumbnailURL(signSVG(compose(doc,font,files),doc)),[doc,files,font]);
  return h('img',{src,alt:'Förhandsvisning av '+doc.name});
}

const steps=[
  {label:'Budskap · stående',help:'Bygg grunden för Eget budskap. Den här layouten används för alla stående storlekar.'},
  {label:'Budskap · liggande',help:'Kontrollera text och bilder på A5 liggande. Dra lagren dit du vill ha dem.'},
  {label:'Pris & erbjudande · stående',help:'Placera kampanjens grafik runt erbjudandet. Butiken fyller sedan i vara och pris.'},
  {label:'Pris & erbjudande · liggande',help:'Kontrollera att grafiken ger plats åt priset på A5 liggande. Spara när du är nöjd.'}
];

function separateFormat(doc,format) {
  const {otherOrientation,alternateLayout,campaignBase,...layout}=atFormat(doc,format);
  return layout;
}

function initialSteps(record) {
  if(!record)return [{...newDocument('message'),blocks:[],splashStyle:'none'},null,null,null];
  const source=record.document;
  const message=messageDesign(source);
  const price=source.type==='price'&&source.campaignOffer?source:source.alternateLayout?.type==='price'?source.alternateLayout:null;
  const prepared=record.design?.prepared;
  return [
    separateFormat(message,'a4'),
    (!prepared||prepared[1])?separateFormat(message,landscape):null,
    price&&(!prepared||prepared[2])?separateFormat(price,'a4'):null,
    price&&(!prepared||prepared[3])?separateFormat(price,landscape):null
  ];
}

function stepLayout(layouts,index) {
  if(layouts[index])return layouts[index];
  if(index===2)return offerDesign(layouts[0]);
  return separateFormat(stepLayout(layouts,index-1),landscape);
}

export function CampaignDesigner({files,font,record,Editor,Icon,onClose,onSaved}) {
  const [layouts,setLayouts]=R.useState(()=>initialSteps(record));
  const [assets,setAssets]=R.useState(files);
  const savedSteps=record?.design?.steps;
  const [approved,setApproved]=R.useState(()=>steps.map((_,i)=>Boolean(savedSteps?.[i]||(!savedSteps&&record?.design?.draft===false))));
  const [step,setStep]=R.useState(record?.design?.draft?record.design.currentStep??0:0);
  const [furthest,setFurthest]=R.useState(record?.design?.furthest??(record&&!record.design?.draft?steps.length-1:0));
  const [name,setName]=R.useState(record?.name||'');
  const [share,setShare]=R.useState(false),[availability,setAvailability]=R.useState(false),[key,setKey]=R.useState('');
  const [login,setLogin]=R.useState('');
  const [busy,setBusy]=R.useState(false),[error,setError]=R.useState('');
  const dirty=R.useRef(false),editor=R.useRef(null),localId=R.useRef(record?.id||uid());
  const nameInput=R.useRef(null),keyInput=R.useRef(null);
  const last=steps.length-1;
  const editing=R.useMemo(()=>({...stepLayout(layouts,step),type:'message'}),[layouts,step]);
  R.useEffect(()=>{let mounted=true;sharedLibrary().then(s=>{if(mounted){setAvailability(s.publish);setLogin(!s.publish&&s.session?.login||'');}}).catch(e=>{if(mounted)setError(e.message);});return()=>{mounted=false;};},[]);
  const edited=R.useCallback(()=>{
    dirty.current=true;
    setApproved(current=>current[step]?current.map((ok,i)=>i===step?false:ok):current);
  },[step]);
  const close=()=>{if(!busy&&(!dirty.current||window.confirm('Stäng utan att spara ändringarna i kampanjmallen?')))onClose();};
  function snapshot() {
    const next=layouts.slice();
    next[step]={...editor.current.doc,type:step>=2?'price':'message',campaignOffer:step>=2};
    return next;
  }
  function navigate(index) {
    if(index===step||busy)return;
    const next=snapshot();
    next[index]=stepLayout(next,index);
    setAssets(editor.current.files);
    setLayouts(next);
    setFurthest(Math.max(index,furthest));
    setError('');
    setStep(index);
  }
  function approve() {
    const next=approved.map((ok,i)=>i===step||ok);
    if(step===last&&next.every(Boolean)){save(false,next);return;}
    setApproved(next);
    dirty.current=true;
    const missing=next.indexOf(false);
    navigate(missing===-1?last:missing);
  }
  async function save(draft,checks=approved) {
    if(busy)return;
    if(!name.trim()){nameInput.current.focus();setError('Ge mallen ett namn för att spara den.');return;}
    if(!draft&&share&&availability==='key'&&!key){keyInput.current.focus();setError('Ange publiceringsnyckeln för att dela mallen.');return;}
    setBusy(true);setError('');
    try {
      const current=snapshot();
      const document={...current[0],otherOrientation:stepLayout(current,1),
        alternateLayout:{...stepLayout(current,2),otherOrientation:stepLayout(current,3)}};
      const result=packLayout(name.trim(),document,editor.current.files);
      result.id=localId.current;
      result.revision=record?.revision||0;
      result.design={mode:'custom',draft,steps:checks,currentStep:step,furthest,prepared:current.map(Boolean)};
      await saveTemplate(result);
      if(!draft&&share){
        if(availability==='wordpress'){
          const published=await publishTemplate(result,key,availability);
          result.revision=published.revision;
          result.publishedCopy=true;
          await saveTemplate(result);
        }else await publishTemplate({...result,id:uid()},key,availability);
      }
      dirty.current=false;
      onSaved(draft?'Utkastet är sparat. Fortsätt under Välj kampanjmall.':share?'Kampanjmallen är sparad och delad.':'Kampanjmallen är sparad.');
    }catch(e){setError(e.message);setBusy(false);}
  }
  const finishing=step===last&&approved.slice(0,last).every(Boolean);
  return h(Modal,{title:'Skapa kampanjmall',close,designer:true},
    h('div',{className:'campaign-settings'},
      h('label',null,'Mallens namn',h('input',{ref:nameInput,value:name,maxLength:100,placeholder:'Till exempel Julklappstips',onChange:e=>{dirty.current=true;setName(e.target.value);}})),
      h('nav',{className:'campaign-steps','aria-label':'Mallskaparens steg'},steps.map(({label},i)=>
        btn((approved[i]?'✓ ':String(i+1)+'. ')+label,()=>navigate(i),{key:label,disabled:busy||i>furthest,
          'aria-label':'Steg '+(i+1)+' av 4, '+label+(approved[i]?', godkänt':''),'aria-current':step===i?'step':undefined})))),
    h('p',{className:'campaign-explanation','aria-live':'polite'},'Steg '+(step+1)+' av 4. '+steps[step].help),
    h(Editor,{key:step,font,initialDocument:editing,initialFiles:assets,editorRef:editor,guideFirstLayer:!record&&step===0&&furthest===0,offerEditor:step>=2,onEdit:edited}),
    h('footer',{className:'campaign-save'},
      step>0&&btn('Tillbaka',()=>navigate(step-1),{disabled:busy}),
      btn(h(R.Fragment,null,h(Icon,{name:'save'}),'Spara utkast'),()=>save(true),{disabled:busy}),
      finishing&&login&&h('a',{className:'button campaign-login',href:login,target:'_blank',rel:'noopener',onClick:()=>{
        const refresh=()=>sharedLibrary().then(s=>{setAvailability(s.publish);if(s.publish)setLogin('');}).catch(e=>setError(e.message));
        window.addEventListener('focus',refresh,{once:true});
      }},'Logga in för att publicera'),
      finishing&&availability&&h('label',{className:'checkbox'},h('input',{type:'checkbox',checked:share,onChange:e=>setShare(e.target.checked)}),availability==='local'?'Dela i provversionen':'Publicera för alla'),
      finishing&&share&&availability==='key'&&h('input',{ref:keyInput,type:'password','aria-label':'Publiceringsnyckel',placeholder:'Publiceringsnyckel',value:key,onChange:e=>setKey(e.target.value)}),
      btn(h(R.Fragment,null,finishing?(share?'Publicera mall':'Godkänn och spara mall'):'Godkänn och fortsätt',
        h(Icon,{name:finishing?'check':'chevron'})),approve,{className:'button confirm-yellow',disabled:busy}),
      error&&h('p',{role:'alert',className:'error'},error)));
}

async function galleryEntry(record,current,files,source) {
  if(record.version===2){
    const original=normalizeDocument(record.document);
    const assets=await verifyAssets(original,record.assets);
    const doc=applyLayout({...record,document:original},current);
    return {id:source+record.id,name:record.name,doc,files:assets,record:{...record,document:original},source};
  }
  const {campaign,files:graphics}=record.campaign&&record.files?record:await unpackTemplate(record);
  return {id:source+(record.id||campaign.name),name:campaign.name,doc:applyDecoration(campaign,current),files:new Map([...files,...graphics]),source,localId:source==='Lokal'?record.id:null};
}
export function CampaignGallery({doc,files,font,onApply,onEdit,onClose,onLegacy}) {
  const [entries,setEntries]=R.useState([]),[selected,setSelected]=R.useState(null),[notice,setNotice]=R.useState(''),[loading,setLoading]=R.useState(true);
  const [manage,setManage]=R.useState(false),[removing,setRemoving]=R.useState(false);
  const [catalogIds,setCatalogIds]=R.useState(null);
  R.useEffect(()=>{
    let live=true;
    const report=e=>{if(live)setNotice(e.message);};
    async function add(record,source){
      const item=await galleryEntry(record,doc,files,source);
      if(live)setEntries(list=>[...list,item]);
    }
    const local=templates().then(rows=>Promise.all(rows.map(r=>add(r,'Lokal').catch(report))));
    const shared=sharedLibrary().then(data=>{
      if(live){
        setManage(data.publish==='wordpress');
        if(data.session)setCatalogIds(new Set(data.templates.map(item=>item.id)));
      }
      return Promise.all(data.templates.map(r=>sharedTemplate(r.id,data.session).then(record=>add(record,'Delad')).catch(report)));
    });
    const builtin=['corner','middle'].map(async id=>add(await christmas(id),'Skyltstudion'));
    Promise.all([local,shared,...builtin].map(job=>job.catch(report))).then(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[doc,files]);
  const sharedRevisions=new Map(entries.filter(e=>e.source==='Delad').map(e=>[e.record?.id,e.record?.revision]));
  const ordered=entries.filter(e=>e.source!=='Lokal'||!e.record?.publishedCopy||!e.record?.revision||(!sharedRevisions.has(e.record.id)&&(!catalogIds||catalogIds.has(e.record.id)))).sort((a,b)=>a.name.localeCompare(b.name,'sv'));
  const selectedEntry=entries.find(e=>e.id===selected);
  const picked=ordered.find(e=>e.id===selected)||(selectedEntry?.record&&ordered.find(e=>e.source==='Delad'&&e.record?.id===selectedEntry.record.id));
  async function removePicked(){
    const shared=picked.source==='Delad';
    const id=picked.record?.id||picked.localId;
    if(removing||!id||(shared&&!manage))return;
    const where=shared?'från det gemensamma biblioteket för alla':'från den här webbläsaren';
    if(!window.confirm('Radera ”'+picked.name+'” '+where+'? Skyltar som redan skapats behåller sitt innehåll.'))return;
    setRemoving(true);
    try{
      if(shared){
        await unpublishTemplate(picked.record);
        setCatalogIds(ids=>new Set([...ids].filter(key=>key!==id)));
        setEntries(items=>items.filter(e=>e.id!==picked.id));
      }
      await deleteTemplate(id,shared);
      setEntries(items=>items.filter(e=>e.id!==picked.id&&!(shared&&e.source==='Lokal'&&e.record?.id===id&&e.record.publishedCopy)));
      setSelected(null);
      setNotice('Mallen har raderats '+where+'.');
    }catch(e){setNotice(e.message);}finally{setRemoving(false);}
  }
  return h(Modal,{title:'Välj kampanjmall',close:onClose},
    notice&&h('p',{role:'alert'},notice),
    h('div',{className:'campaign-gallery'},ordered.map(item=>h('button',{key:item.id,type:'button','aria-pressed':picked?.id===item.id,className:'theme-card'+(picked?.id===item.id?' chosen':''),onClick:()=>setSelected(item.id)},
      h('div',{className:'theme-preview'},h(Preview,{doc:item.doc,files:item.files,font})),h('strong',null,item.name),
      h('small',null,item.record?.design?.draft?'Utkast':item.source)))),
    loading&&h('p',{role:'status'},'Hämtar mallar…'),
    picked&&h('div',{className:'campaign-detail'},h(Preview,{doc:picked.doc,files:picked.files,font}),
      h('div',null,h('h3',null,picked.name),h('p',null,doc.type==='price'?'Pris & erbjudande':'Eget budskap'),
        (picked.source==='Lokal'||(manage&&picked.source==='Delad'))&&picked.record&&btn('Redigera mall',()=>onEdit(picked.record,picked.files)),
        (picked.source==='Lokal'||(manage&&picked.source==='Delad'))&&btn('Radera mall',removePicked,{className:'button delete-template',disabled:removing}),
        btn(picked.record?.design?.draft?'Prova utkast på skylten':'Använd kampanjmall',()=>onApply(picked),{className:'button confirm-yellow'}))),
    btn('Öppna äldre mallbyggaren',onLegacy,{className:'button text-button'}));
}
