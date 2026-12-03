import {RotationControl} from './rotation-control.js';
import {rotationTransform} from './rotation.js';
import {React as R} from '../vendor/engine.js';
import {blankCampaign,element,orientation,readGraphic,christmas} from './campaign.js';
import {templates,saveTemplate,packTemplate,unpackTemplate} from './template-library.js?v=2';
import {download} from './storage.js';
import {compose,sceneMarkup} from './scene.js?v=pattern';
import {isDeleteShortcut} from './interactions.js?v=pattern';
import {PicturePicker} from './picture-library.js';
import {switchFormat} from './model.js';

const h=R.createElement;
const button=(label,action,props={})=>h('button',{type:'button',className:'button',onClick:action,...props},label);
const field=(label,control)=>h('label',{className:'field'},h('span',{className:'label'},label),control);
const slider=(label,value,min,max,onChange)=>field(label+' · '+Math.round(value)+' %',h('input',{type:'range','aria-label':label,min,max,value,step:1,onChange:e=>onChange(+e.target.value)}));

export function TemplateEditor({doc,files:initial,font,onApply,onClose}) {
  const [campaign,set]=R.useState(()=>structuredClone(doc.campaign||blankCampaign()));
  const [files,setFiles]=R.useState(()=>new Map(initial));
  const [selected,select]=R.useState(campaign.elements[0]?.id),[format,setFormat]=R.useState(doc.format);
  const [library,setLibrary]=R.useState([]),[status,message]=R.useState(''),[busy,wait]=R.useState(false);
  const [changed,dirty]=R.useState(false),[recordId,setId]=R.useState(null);
  const [picking,setPicking]=R.useState(false);
  const dialog=R.useRef(),importInput=R.useRef(),drag=R.useRef();
  const active=campaign.elements.find(e=>e.id===selected),key=orientation(format),box=active?.[key];
  const proof=R.useMemo(()=>({...switchFormat(doc,format),campaign}),[doc,format,campaign]);
  const scene=R.useMemo(()=>compose(proof,font,files),[proof,font,files]);
  const markup=R.useMemo(()=>sceneMarkup(scene,'template'),[scene]);
  const refresh=async()=>setLibrary((await templates()).filter(r=>r.version===1).sort((a,b)=>a.name.localeCompare(b.name,'sv')));
  R.useEffect(()=>{dialog.current.showModal();refresh().catch(e=>message(e.message));},[]);
  const run=async fn=>{wait(true);message('');try{await fn();}catch(e){message(e.message||'Åtgärden kunde inte genomföras.');}finally{wait(false);}};
  const mayLeave=()=>!changed||confirm('Lämna dina osparade malländringar?');
  const close=()=>{if(!busy&&mayLeave())onClose();};
  const edit=fn=>{dirty(true);set(prev=>fn(structuredClone(prev)));};
  const removeSelected=()=>{
    edit(c=>({...c,elements:c.elements.filter(e=>e.id!==selected)}));
    select(campaign.elements.find(e=>e.id!==selected)?.id);
  };
  const handleKey=e=>{
    if(active&&!picking&&!busy&&!drag.current&&isDeleteShortcut(e)){e.preventDefault();removeSelected();}
  };
  const editActive=fn=>edit(c=>{const e=c.elements.find(e=>e.id===selected);if(e)fn(e);return c;});
  const position=(property,value)=>editActive(e=>{e[key][property]=value;});
  const load=(label,get,id=null)=>{if(!mayLeave())return;run(async()=>{
    const next=await get();
    set(next.campaign);setFiles(new Map([...initial,...next.files]));select(next.campaign.elements[0]?.id);
    setId(id);dirty(false);message(label);
  });};
  const save=()=>run(async()=>{
    const id=recordId||crypto.randomUUID();
    await saveTemplate({...packTemplate(campaign,files),id,name:campaign.name});
    setId(id);dirty(false);await refresh();message('Mallen är sparad på den här datorn.');
  });
  const addGraphic=([asset])=>{
    if(campaign.elements.length>=12)throw Error('En mall kan ha högst tolv grafikelement.');
    const id=crypto.randomUUID(),e=element(id,asset.name.replace(/\.[^.]+$/,''));
    if(asset.data.length>40e6)throw Error('Grafiken är för stor. Välj en mindre bild.');
    packTemplate({...campaign,name:campaign.name.trim()||'Ny kampanj',elements:[...campaign.elements,e]},new Map([...files,[id,asset]]));
    setFiles(prev=>new Map([...prev,[id,asset]]));edit(c=>({...c,elements:[...c.elements,e]}));select(e.id);
  };
  const loadImport=file=>{if(file)load('Mallfilen är öppnad.',async()=>{
    if(file.size>150e6)throw Error('Mallfilen är för stor.');
    return unpackTemplate(JSON.parse(await file.text()));
  });};
  const dragStart=(event,id)=>{
    if(event.button!==0)return;
    const e=campaign.elements.find(el=>el.id===id),area=event.currentTarget.ownerSVGElement.getBoundingClientRect();
    select(id);event.currentTarget.focus({preventScroll:true});event.currentTarget.setPointerCapture(event.pointerId);
    drag.current={id,x:event.clientX,y:event.clientY,box:e[key],area};
  };
  const dragMove=event=>{
    const d=drag.current;if(!d)return;
    const limit=v=>Math.max(-100,Math.min(100,v));
    const x=limit(d.box.x+(event.clientX-d.x)/d.area.width*100),y=limit(d.box.y+(event.clientY-d.y)/d.area.height*100);
    edit(c=>{Object.assign(c.elements.find(e=>e.id===d.id)[key],{x,y});return c;});
  };
  return h('dialog',{className:'dialog template-editor',ref:dialog,onKeyDown:handleKey,onCancel:e=>{e.preventDefault();close();}},
    h('div',{className:'dialog-head'},h('h2',null,'Mallbyggaren'),button('Stäng',close,{disabled:busy})),
    h('fieldset',{disabled:busy,className:'template-work'},
      h('section',{className:'template-controls'},
        h('h3',null,'Mallbibliotek'),
        h('select',{'aria-label':'Öppna mall',value:'',onChange:e=>{
          const id=e.target.value;if(!id)return;
          if(id==='blank')load('',async()=>({campaign:blankCampaign(),files:new Map()}));
          else if(['middle','corner'].includes(id))load('',()=>christmas(id));
          else load('',()=>unpackTemplate(library.find(r=>r.id===id)),id);
        }},h('option',{value:''},'Öppna en mall…'),h('option',{value:'blank'},'Tom mall'),h('optgroup',{label:'Exempel'},h('option',{value:'corner'},'Julklappstips – hörnband'),h('option',{value:'middle'},'Julklappstips – mittband')),h('optgroup',{label:'Sparade på denna dator'},library.map(r=>h('option',{key:r.id,value:r.id},r.name)))),
        button('Öppna mallfil',()=>importInput.current.click()),
        field('Mallens namn',h('input',{value:campaign.name,maxLength:100,onChange:e=>{const name=e.target.value;edit(c=>({...c,name}));}})),
        button('Skapa variant',()=>{setId(null);edit(c=>({...c,name:(c.name.slice(0,89)+' – variant')}));}),
        h('h3',null,'Grafik'),
        campaign.elements.map(e=>button(e.name,()=>select(e.id),{key:e.id,className:'button '+(e.id===selected?'chosen':''),'aria-pressed':e.id===selected})),
        button('Lägg till grafik',()=>setPicking(true),{disabled:campaign.elements.length>=12}),
        h('a',{href:new URL('../bildbibliotek.html',import.meta.url).href,target:'_blank',rel:'noopener'},'Hantera bildbibliotek'),
        picking&&h(PicturePicker,{onPick:addGraphic,onUpload:readGraphic,onClose:()=>setPicking(false),accept:'image/png,image/svg+xml,.svg'}),
        h('input',{ref:importInput,type:'file',accept:'.json',hidden:true,onChange:e=>{loadImport(e.target.files[0]);e.target.value='';}})),
      h('section',{className:'template-stage'},h('div',{className:'placement-buttons'},...['a4','a5-landscape'].map(f=>button(f==='a4'?'Stående':'Liggande',()=>setFormat(f),{key:f,className:'button '+(orientation(f)===key?'chosen':'')}))),
        h('svg',{viewBox:`0 0 ${scene.width} ${scene.height}`,style:{aspectRatio:scene.width+'/'+scene.height,'--template-ratio':scene.width/scene.height},'aria-label':'Mallförhandsvisning'},
          h('g',{dangerouslySetInnerHTML:{__html:markup}}),
          scene.graphics?.map(b=>h('rect',{key:b.id,tabIndex:-1,transform:rotationTransform(b),x:b.x,y:b.y,width:b.w,height:b.h,fill:'transparent',stroke:b.id===selected?'#57aace':'none',strokeDasharray:'6 5',vectorEffect:'non-scaling-stroke',onPointerDown:e=>dragStart(e,b.id),onPointerMove:dragMove,onPointerUp:()=>drag.current=null,onPointerCancel:()=>drag.current=null}))),
        scene.error&&h('p',{className:'error'},scene.error)),
      h('section',{className:'template-controls'},h('h3',null,active?.name||'Placering'),active?h(R.Fragment,null,
        field('Typ av placering',h('select',{value:active.role,onChange:e=>{const role=e.target.value;editActive(item=>item.role=role);}},h('option',{value:'decor'},'Fri dekor'),h('option',{value:'band',disabled:campaign.elements.some(e=>e.role==='band'&&e.id!==active.id)},doc.type==='price'?'Band mellan rubrik och erbjudande':'Band efter första textblocket'))),
        h(RotationControl,{value:box.rotation,onChange:value=>position('rotation',value)}),
        slider('Bredd',box.width,3,150,v=>position('width',v)),
        slider('Vågrätt',box.x,-100,100,v=>position('x',v)),slider('Lodrätt',box.y,-100,100,v=>position('y',v)),
        active.role==='band'&&slider('Tillåtet överhäng',box.overlap,0,85,v=>position('overlap',v)),
        button('Ta bort element',removeSelected,{title:'Ta bort element (Delete)'}),
        h('p',{className:'hint'},'Dra grafiken på skylten. Placeringen sparas separat för stående och liggande format.')):h('p',null,'Välj en mall eller lägg till din första bild.'))),
    h('footer',{className:'template-actions'},h('span',{role:'status'},busy?'Läser…':status),
      button('Hämta mallfil',()=>run(()=>download(new Blob([JSON.stringify(packTemplate(campaign,files))],{type:'application/json'}),campaign.name+'.mall.json')),{disabled:busy||!campaign.name.trim()}),
      button('Spara mall lokalt',save,{disabled:busy||!campaign.name.trim()||!!scene.error}),
      button('Använd på skylten',()=>onApply(campaign,files),{className:'button primary',disabled:busy||!!scene.error||!campaign.name.trim()})));
}
