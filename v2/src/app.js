import {LayerHandle} from './layer-handle.js';
import {RotationControl} from './rotation-control.js';
import {rotationTransform} from './rotation.js';
import {CampaignDesigner,CampaignGallery} from './campaign-studio.js?v=frame1';
import {changeCampaignType,atFormat,hasCampaign,removeCampaign,applyDecoration} from './campaign-layout.js';
import {readGraphic} from './campaign.js';
import {TemplateEditor} from './template-editor.js?v=pattern';
import {PicturePicker} from './picture-library.js';
import {React as R,ReactDOM,parseFont,art,extraArt} from '../vendor/engine.js';
import {loadFonts,outlineData} from '../../assets/message-layout.js';
import {newDocument,newSplash,block,clone,uid,formats,themes,textAlignment,splashStyles,imageShapes,comparisonUnits,maxImageSize,switchFormat,normalizeDocument,sheetPlan} from './model.js';
import {compose,framePath,sceneMarkup,signSVG,sheetSVG} from './scene.js?v=frame1';
import {listSaved,saveRecord,deleteRecord,packedDocument,thumbnailURL,download,readPicture,verifyAssets} from './storage.js';
import {makePDF,printSheet} from './export.js?v=pattern';
import {isDeleteShortcut,reorderBlocks,insertionBefore,resizeImageCentered,centerImage,placeImage,panPhoto} from './interactions.js?v=pattern';
const h=R.createElement;
const readDesignerPicture=file=>file.type==='image/svg+xml'||/\.svg$/i.test(file.name)?readGraphic(file):readPicture(file);
const icons={
  frameLeft:'M3 2v20M6 5h9v5H6zM6 14h15v5H6z',
  frameCenter:'M12 2v3m0 5v4m0 5v3M7 5h10v5H7zM3 14h18v5H3z',
  frameRight:'M21 2v20M9 5h9v5H9zM3 14h15v5H3z',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',unlock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 7.5-2M12 14v3',move:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',crop:'M6 2v16h16M2 6h16v16',grip:'M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01',alignLeft:'M4 5h16M4 10h10M4 15h16M4 20h10',alignCenter:'M4 5h16M7 10h10M4 15h16M7 20h10',alignRight:'M4 5h16M10 10h10M4 15h16M10 20h10',plus:'M12 5v14M5 12h14',folder:'M3 7V5h7l2 2h9v13H3Z',save:'M5 3h12l4 4v14H3V3ZM7 3v6h10V3M7 21v-8h10v8',undo:'M8 5 3 10l5 5M3 10h10a7 7 0 0 1 7 7',redo:'m16 5 5 5-5 5M21 10H11a7 7 0 0 0-7 7',print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6Z',image:'M3 3h18v18H3ZM3 17l6-6 4 4 3-3 5 5M16 7h.01',text:'M4 5h16M12 5v15M8 20h8',chevron:'m8 4 8 8-8 8',close:'m6 6 12 12M6 18 18 6',download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',arrow:'M12 4v16M5 11l7-7 7 7',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',copy:'M8 8h13v13H8ZM3 16V3h13',check:'m4 12 5 5L20 6',spark:'m12 3 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z',expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'};
const Icon=({name,...props})=>h('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,...props},h('path',{d:icons[name]||icons.spark}));
const Button=({icon,children,className='',...p})=>h('button',{type:'button',className:'button '+className,...p},icon&&h(Icon,{name:icon}),children);
const Field=({label,children,hint})=>h('label',{className:'field'},h('span',{className:'label'},label),children,hint&&h('small',null,hint));
const controlGroup=(label,...controls)=>h('div',{className:'inspector-group',role:'group','aria-label':label},...controls);
const Select=({value,onChange,options,...props})=>h('select',{value,onChange:e=>onChange(e.target.value),...props},options.map(o=>h('option',{key:typeof o==='string'?o:o[0],value:typeof o==='string'?o:o[0]},typeof o==='string'?o:o[1])));
function Slider({label,value,onChange,min,max,step=1,suffix='',disabled=false}){return h(Field,{label:h('span',{className:'range-label'},label,h('output',null,Math.round(value*100)/100+suffix))},h('input',{'aria-label':label,type:'range',disabled,min,max,step,value,onChange:e=>onChange(Number(e.target.value))}));}
function PrintPlacements({format,value,onChange}) {
  const sign=formats[format];
  const options=[['single',sign.name,'En skylt på eget ark']];
  if(format==='a5')options.push(['center','1 × A5 på A4','Centrerad på arket'],['two','2 × A5 på A4','Sida vid sida på liggande ark']);
  if(format==='a6')options.push(['four','4 × A6 på A4','Två rader med två skyltar i varje']);
  return h('fieldset',{className:'print-placements'},h('legend',null,'Placering på papper'),
    options.map(([id,label,description])=>{
      const sheet=sheetPlan(format,id);
      return h('label',{key:id,className:'print-placement'},
        h('svg',{viewBox:`-10 -10 ${sheet.w+20} ${sheet.h+20}`,'aria-hidden':true},
          h('rect',{width:sheet.w,height:sheet.h,fill:'white',stroke:'currentColor',vectorEffect:'non-scaling-stroke'}),
          sheet.copies.map(({x,y},i)=>h('rect',{key:i,x:x+3,y:y+3,width:sign.w-6,height:sign.h-6,
            fill:'#d6f2f5',stroke:'currentColor',strokeWidth:.8,vectorEffect:'non-scaling-stroke'}))),
        h('span',null,h('strong',null,label),h('small',null,description)),
        h('input',{type:'radio',name:'print-placement',value:id,checked:value===id,onChange:()=>onChange(id)}));
    }));
}
function Dialog({title,onClose,children,wide=false}) {
  const ref=R.useRef();R.useEffect(()=>{const d=ref.current;d.showModal();return()=>d.close();},[]);
  return h('dialog',{ref,className:wide?'dialog wide':'dialog',onCancel:e=>{e.preventDefault();onClose();}},h('div',{className:'dialog-head'},h('h2',null,title),h(Button,{icon:'close',className:'icon-button',onClick:onClose,'aria-label':'Stäng'})),children);
}
function SplashPynt({value,onChange,disabled=false}) {
  return h('fieldset',{className:'icon-choices splash-pynt',disabled},h('legend',null,'Splashpynt'),
    h('div',null,splashStyles.map(({id,name,asset})=>{
      const motif=extraArt[asset]||art[asset];
      const singleStar=id==='glitter';
      return h(Button,{key:id,title:name,'aria-pressed':value===id,className:value===id?'chosen':'',onClick:()=>onChange(id)},
        motif?h('svg',{'aria-hidden':true,viewBox:singleStar?'0 0 48 84':motif.viewBox,fill:id==='wow'?'#d2232a':'#ffb445'},
          (singleStar?motif.paths.slice(0,1):motif.paths).map((d,i)=>h('path',{key:i,d}))):
          h('svg',{'aria-hidden':true,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor'},h('circle',{cx:12,cy:12,r:9}),h('path',{d:'M6 18 18 6'})),
        name);
    })));
}
function ImageShapePicker({value,onChange}) {
  return h('fieldset',{className:'icon-choices image-shapes'},h('legend',null,'Bildform'),
    h('div',null,imageShapes.map(([shape,name])=>{
      const height=shape==='rounded'?15:20;
      const icon=shape==='original'?h(Icon,{name:'image'}):
        h('svg',{'aria-hidden':true,viewBox:'0 0 24 24',fill:'currentColor'},
          h('path',{d:framePath(shape,2,(24-height)/2,20,height)}));
      return h(Button,{key:shape,title:name,'aria-pressed':shape===value,
        className:shape===value?'chosen':'',onClick:()=>onChange(shape)},icon,shape==='square'?'Kvadrat':name);
    })));
}
function NewSignDialog({onClose,onCreate}) {
  const [type,setType]=R.useState('price'),[format,setFormat]=R.useState('a4');
  return h(Dialog,{title:'Vad ska vi skylta med?',onClose},
    h('div',{className:'new-options',role:'group','aria-label':'Skylttyp'},
      [['price','Pris & erbjudande','spark'],['message','Eget budskap','text']].map(([id,label,icon])=>
        h(Button,{key:id,icon,className:type===id?'chosen':'','aria-pressed':type===id,onClick:()=>setType(id)},label))),
    h('fieldset',{className:'new-formats'},h('legend',null,'Skyltformat'),
      h('div',null,Object.entries(formats).map(([id,{name}])=>
        h('label',{key:id},h('input',{type:'radio',name:'new-sign-format',value:id,checked:format===id,onChange:()=>setFormat(id)}),name)))),
    h('div',{className:'dialog-actions'},h(Button,{onClick:onClose},'Avbryt'),
      h(Button,{className:'confirm-yellow',onClick:()=>onCreate(type,format)},'Skapa skylt')));
}
function App({font,initialDocument,initialFiles,editorRef,offerEditor=false,guideFirstLayer=false,onEdit}) {
  const designer=Boolean(editorRef);
  const [doc,setDoc]=R.useState(()=>initialDocument||newDocument()),[files,setFiles]=R.useState(()=>initialFiles||new Map());
  const [selected,setSelected]=R.useState(()=>doc.type==='price'?'price':doc.blocks[0]?.id);
  R.useImperativeHandle(editorRef||null,()=>({doc,files}),[doc,files]);
  R.useEffect(()=>{if(onEdit&&doc!==initialDocument)onEdit();},[doc]);
  const [modal,setModal]=R.useState(null),[themeDraft,setThemeDraft]=R.useState('none'),[category,setCategory]=R.useState('Alla'),[search,setSearch]=R.useState('');
  const [saved,setSaved]=R.useState([]),[saveName,setSaveName]=R.useState(''),[copySave,setCopySave]=R.useState(false),[toast,setToast]=R.useState('');
  const [campaignSource,setCampaignSource]=R.useState(null);
  const [protect,setProtect]=R.useState(false);
  const [busy,setBusy]=R.useState(false),[savedFingerprint,setSavedFingerprint]=R.useState(''),[placement,setPlacement]=R.useState('single'),[cuts,setCuts]=R.useState(true);
  const [dropHint,setDropHint]=R.useState(null);
  const [guideLayer,setGuideLayer]=R.useState(null);
  const inspector=R.useRef(null),handleDrag=R.useRef(null);
  const [handleDraft,setHandleDraft]=R.useState(null);
  const blankPress=R.useRef(null);
  const [deferInspector,setDeferInspector]=R.useState(false);
  const [zoom,setZoom]=R.useState(1),[focus,setFocus]=R.useState(false),[fit,setFit]=R.useState({w:460,h:650}),[crop,setCrop]=R.useState(false);
  const history=R.useRef({past:[],future:[],lastKey:'',lastTime:0}),[historyVersion,setHistoryVersion]=R.useState(0),stage=R.useRef(),importInput=R.useRef(),drag=R.useRef(null);
  const fingerprint=JSON.stringify(doc),dirty=fingerprint!==savedFingerprint;
  const activeDoc=R.useMemo(()=>{
    if(modal==='themes')return {...doc,campaign:null,theme:themeDraft};
    if(handleDraft){
      const {id,field,value}=handleDraft;
      if(field==='splashTransform')return {...doc,splashes:doc.splashes.map(layer=>layer.id===id?{...layer,...value}:layer)};
      if(field==='imageTransform')return {...doc,images:doc.images.map(layer=>layer.id===id?{...layer,...value}:layer)};
      if(field==='position')return {...doc,layout:{...doc.layout,position:value}};
      return {...doc,blocks:doc.blocks.map(b=>b.id===id?{...b,[field]:value}:b)};
    }
    return doc;
  },[doc,modal,themeDraft,handleDraft]);
  const scene=R.useMemo(()=>compose(activeDoc,font,files,{offerEditor,templateEditor:designer}),[activeDoc,font,files,offerEditor,designer]);
  const activeSplash=doc.type==='message'&&activeDoc.splashes.find(layer=>layer.id===selected);
  const price=activeSplash?activeSplash.price:doc.price;
  const activeImage=activeDoc.images.find(image=>image.id===selected);
  const photoItem=activeImage&&scene.items.find(item=>item.id===selected);
  R.useEffect(()=>{if((activeImage||activeSplash)&&inspector.current)inspector.current.scrollTop=0;},[selected,activeImage?.assetId]);
  R.useEffect(()=>{setCrop(false);},[selected,doc.type,activeImage?.assetId]);
  const f=formats[doc.format],activeBlock=activeDoc.blocks.find(b=>b.id===selected),currentTheme=themes.find(t=>t.id===doc.theme);
  const hasSelection=doc.type==='price'||Boolean(activeBlock||activeImage||activeSplash);
  const inspectorHidden=!hasSelection||deferInspector;
  const locked=id=>doc.lockedLayers?.includes(id)??false;
  const textGroupLocked=doc.blocks.some(b=>locked(b.id));
  const confirmUnlock=()=>window.confirm('Lagret är låst för att skydda layouten. Är du säker på att du vill låsa upp det?');
  function lockButton(id,name){
    const isLocked=locked(id),label=(isLocked?'Lås upp ':'Lås ')+name;
    return h(Button,{icon:isLocked?'lock':'unlock',className:'icon-button layer-lock'+(isLocked?' chosen':''),title:label,'aria-label':label,'aria-pressed':isLocked,
      onClick:()=>{if(isLocked&&!confirmUnlock())return;
        setCrop(false);setSelected(id);
        update(d=>({...d,lockedLayers:isLocked?d.lockedLayers.filter(item=>item!==id):[...(d.lockedLayers??[]),id]}));
      }});
  }
  const update=(fn,key='')=>setDoc(prev=>{
    const next=typeof fn==='function'?fn(clone(prev)):fn;if(JSON.stringify(next)===JSON.stringify(prev))return prev;
    setProtect(true);const hist=history.current,now=Date.now();
    if(!key||hist.lastKey!==key||now-hist.lastTime>700){hist.past.push(prev);if(hist.past.length>70)hist.past.shift();}
    hist.future=[];hist.lastKey=key;hist.lastTime=now;setHistoryVersion(v=>v+1);return next;
  });
  const set=(key,value)=>update(d=>({...d,[key]:value}),key);
  const setPrice=(key,value)=>update(d=>{
    const target=activeSplash?d.splashes.find(layer=>layer.id===selected)?.price:d.price;
    if(target&&!locked(activeSplash?selected:'price')){
      target[key]=value;
      if(key==='showRecommended'&&value)target.showOriginal=false;
      if(key==='showOriginal'&&value)target.showRecommended=false;
    }
    return d;
  },(activeSplash?selected:'price')+'.'+key);
  const setSplash=(id,changes,key='')=>update(d=>{
    const layer=d.splashes.find(item=>item.id===id);
    if(layer&&!locked(id))Object.assign(layer,changes);
    return d;
  },key&&id+'.'+key);
  const addSplash=()=>{
    const layer=newSplash();
    update(d=>({...d,splashes:[...d.splashes,layer]}));
    setSelected(layer.id);
  };
  const setBlock=(key,value)=>update(d=>{const b=d.blocks.find(b=>b.id===selected);if(b&&!locked(selected))b[key]=value;return d;},selected+key);
  function setTextAlignment(mode) {
    update(d=>{
      const block=d.blocks.find(b=>b.id===selected);
      if(block&&!locked(selected)){
        block.autoAlign=mode==='auto';
        block.align=block.autoAlign?'center':mode;
      }
      return d;
    },selected+'align');
  }
  const editImage=(id,change,key='')=>update(d=>{
    d.images=d.images.map(image=>image.id===id&&!locked(id)?change(image,d.format):image);
    return d;
  },key&&id+'.'+key);
  const setImage=(key,value,id=selected)=>editImage(id,(image,format)=>{
    if(key!=='size'&&key!=='shape')return {...image,[key]:value};
    const changes={[key]:value},asset=files.get(image.assetId);
    if(key==='shape'&&value==='original'&&asset)changes.ratio=asset.width/asset.height;
    return resizeImageCentered(image,changes,format);
  },key);
  function stepHistory(from,to){
    const hist=history.current,target=hist[from].at(-1);
    if(!target)return;
    if(doc.lockedLayers?.some(id=>!target.lockedLayers?.includes(id))&&!confirmUnlock())return;
    hist[to].push(doc);setDoc(hist[from].pop());hist.lastKey='';setHistoryVersion(v=>v+1);
  }
  const undo=()=>stepHistory('past','future');
  const redo=()=>stepHistory('future','past');
  const notify=message=>setToast(message);
  const run=async fn=>{setBusy(true);try{await fn();}catch(e){notify(e.message||'Något gick fel. Försök igen.');}finally{setBusy(false);}};
  const mayReplace=()=>!protect||!dirty||window.confirm('Du har osparade ändringar. Lämna dem och öppna en annan skylt? Välj Avbryt om du vill spara först.');
  const replace=(d,newFiles=new Map(),isSaved=false,shouldProtect=true)=>{
    setProtect(shouldProtect);
    setDoc(d);setFiles(newFiles);setSelected(d.type==='price'?'price':d.blocks[0]?.id);setModal(null);setPlacement('single');setZoom(1);setCrop(false);
    history.current={past:[],future:[],lastKey:'',lastTime:0};setHistoryVersion(v=>v+1);setSavedFingerprint(isSaved?JSON.stringify(d):'');
  };
  R.useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),6500);return()=>clearTimeout(t);},[toast]);
  R.useEffect(()=>{
    const handler=e=>{if(dirty&&protect){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);
  },[dirty,protect]);
  function removeSelectedLayer() {
    if(locked(selected))return;
    if(activeBlock) {
      update(d=>({...d,blocks:d.blocks.filter(b=>b.id!==selected)}));
      setSelected(null);
    } else if(activeSplash) {
      update(d=>({...d,splashes:d.splashes.filter(layer=>layer.id!==selected)}));
      setSelected(null);
    } else if(activeImage) {
      update(d=>({...d,images:d.images.filter(image=>image.id!==selected)}));
      setSelected(doc.images.find(image=>image.id!==selected)?.id??doc.blocks[0]?.id);
    }
  }
  R.useEffect(()=>{
    const handler=e=>{
      if(handleDrag.current||modal||(e.target.closest('input,textarea,select')||e.target.closest('dialog')&&!e.target.closest('dialog')?.classList.contains('campaign-designer'))||e.target.isContentEditable)return;
      if(doc.type==='message'&&(activeBlock||activeImage||activeSplash)&&!drag.current&&isDeleteShortcut(e)){
        e.preventDefault();removeSelectedLayer();
      } else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
        e.preventDefault();e.shiftKey?redo():undo();
      }
    };
    window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);
  },[doc,selected,modal,historyVersion]);
  R.useEffect(()=>{
    const measure=()=>{if(!stage.current)return;const box=stage.current.getBoundingClientRect(),style=getComputedStyle(stage.current),w=Math.max(180,box.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)),height=Math.max(250,box.height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom));const scale=Math.min(w/f.w,height/f.h);setFit({w:f.w*scale,h:f.h*scale});};
    const observer=new ResizeObserver(measure);observer.observe(stage.current);window.addEventListener('resize',measure);measure();
    return()=>{observer.disconnect();window.removeEventListener('resize',measure);};
  },[doc.format,focus]);
  function openDesigner(record=null,assets=new Map()){
    setCampaignSource({record,assets});
    setModal('design-campaign');
  }
  function applyCampaignEntry(item){
    setFiles(previous=>new Map([...previous,...item.files]));
    update(item.doc);
    setSelected(item.doc.type==='price'?'price':item.doc.blocks[0]?.id);
    setModal(null);
    notify('Kampanjmallen är tillämpad. Du kan ångra ändringen.');
  }
  function clearCampaign() {
    const next=removeCampaign(doc);
    update(next);
    setSelected(next.type==='price'?'price':next.blocks[0]?.id);
    notify('Kampanjmallen har tagits bort från skylten.');
  }
  const backgroundLabel='bakgrund';
  const hasDecoration=Boolean(doc.campaign)||doc.theme!=='none';
  const openThemes=()=>{setThemeDraft(doc.theme);setCategory('Alla');setSearch('');setModal('themes');};
  const openSaved=()=>run(async()=>{setSaved((await listSaved()).sort((a,b)=>b.updated-a.updated));setSearch('');setModal('saved');});
  const openSave=(asCopy=false)=>{setSaveName(doc.name);setCopySave(asCopy);setModal('save');};
  const doSave=()=>run(async()=>{
    const next={...doc,name:saveName.trim()||'Min skylt',id:copySave?uid():doc.id};
    const thumbnail=thumbnailURL(signSVG(compose(next,font,files),next,'saved'));
    await saveRecord({id:next.id,name:next.name,updated:Date.now(),thumbnail,...packedDocument(next,files)});
    setDoc(next);setSavedFingerprint(JSON.stringify(next));setModal(null);notify('Skylten är sparad på den här datorn.');
  });
  function insertPictures(pictures,fromLibrary,replaceId=null) {
    const assets=new Map(),layers=pictures.map((asset,offset)=>{
      const assetId=uid(),index=doc.images.length+offset;
      assets.set(assetId,asset);
      const layer={id:replaceId??uid(),assetId,ratio:asset.width/asset.height,shape:fromLibrary?'original':'circle',
        size:fromLibrary||index?35:50,x:0,y:0,
        behindText:false,zoom:1,focusX:50,focusY:50};
      return centerImage(layer,doc.format);
    });
    setFiles(prev=>new Map([...prev,...assets]));
    if(replaceId) {
      const {assetId,ratio,zoom,focusX,focusY}=layers[0];
      editImage(replaceId,(image,format)=>resizeImageCentered(image,{assetId,ratio,zoom,focusX,focusY,
        shape:fromLibrary?'original':image.shape},format));
    } else update(d=>({...d,images:[...d.images,...layers]}));
    setSelected(layers.at(-1).id);setCrop(false);
  }
  const importFile=event=>{const file=event.target.files[0];event.target.value='';if(!file)return;run(async()=>{
    if(file.size>150e6)throw Error('Skyltfilen är för stor.');
    const pack=JSON.parse(await file.text());if(pack.kind!=='jordnara-sign'||pack.version!==2)throw Error('Välj en skyltfil från Skyltstudion 2.0. Äldre skyltar kan fortfarande öppnas i den tidigare versionen.');
    const d=normalizeDocument(pack.document);const assets=await verifyAssets(d,pack.assets);d.id=uid();
    if(mayReplace())replace(d,assets);notify('Skyltfilen är öppnad. Välj Spara för att lägga den i Mina skyltar.');
  });};
  const downloadProject=()=>download(new Blob([JSON.stringify(packedDocument(doc,files))],{type:'application/json'}),`${doc.name}.skylt.json`);
  const moveBlock=(direction,id=selected)=>update(d=>{const i=d.blocks.findIndex(b=>b.id===id),j=i+direction;if(i>=0&&j>=0&&j<d.blocks.length&&!locked(id)&&!locked(d.blocks[j].id))[d.blocks[i],d.blocks[j]]=[d.blocks[j],d.blocks[i]];return d;});
  const addBlock=role=>{if(doc.blocks.length>=8)return;const b=block(role,role==='headline'?'En ny rubrik':'Skriv din text här');update(d=>({...d,blocks:[...d.blocks,b]}));setSelected(b.id);};
  const changeType=type=>{update(d=>changeCampaignType(d,type));setSelected(type==='price'?'price':(doc.alternateLayout&&doc.type!==type?doc.alternateLayout:doc).blocks[0]?.id);};
  const changeFormat=value=>{update(d=>d.alternateLayout?atFormat(d,value):switchFormat(d,value));setPlacement('single');};
  // Pointer capture can send a layer's click to the overlay after a drag.
  // Clear the selection only for a click that also started on empty canvas.
  function blankCanvasTarget(target){
    return !target.closest('[data-block], button');
  }
  function rememberBlankPress(e){
    blankPress.current=doc.type==='message'&&e.button===0&&blankCanvasTarget(e.target)
      ?{x:e.clientX,y:e.clientY}:null;
  }
  function clearCanvasSelection(e){
    const start=blankPress.current;
    blankPress.current=null;
    if(start&&blankCanvasTarget(e.target)&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6)setSelected(null);
  }
  function dragStart(event,idOverride=null,source='canvas') {
    if(handleDrag.current||event.button!==0||event.target.closest('[data-order-control]'))return;
    const target=idOverride||event.target.closest('[data-block]')?.dataset.block;if(!target)return;
    // A selected background photo can be dragged through overlapping text.
    // A simple click there still selects the text.
    const overPhoto=event.target.dataset.kind!=='splash'&&source==='canvas'&&activeImage&&!locked(selected)&&(crop||activeImage.behindText)&&target!==selected
      &&document.elementsFromPoint(event.clientX,event.clientY).some(el=>el.dataset.block===selected);
    const id=overPhoto?selected:target;
    const layer=doc.images.find(image=>image.id===id);
    const splash=scene.hits.find(hit=>hit.kind==='splash'&&hit.id===id);
    setSelected(id);
    if(locked(id)||(layer&&source==='list'))return;
    event.preventDefault();
    (source==='list'?event.currentTarget:event.target.closest('[data-block]')).focus({preventScroll:true});
    event.currentTarget.setPointerCapture(event.pointerId);
    const r=event.currentTarget.getBoundingClientRect();
    if(!hasSelection&&source==='canvas')setDeferInspector(true);
    drag.current={id,splash,clickTarget:target,source,startX:event.clientX,startY:event.clientY,initial:layer?clone(layer):null,width:r.width,height:r.height,moved:false,target:null};
  }
  // Positions are stored as percentages. Keep the magnetic zone six screen pixels wide on either side at every zoom.
  function snapAxis(value,center,pixels){
    return Math.abs(value-center)*pixels/100<=6?center:value;
  }
  function dragMove(event) {
    const d=drag.current;if(!d)return;
    const distance=Math.hypot(event.clientX-d.startX,event.clientY-d.startY);
    if(!d.moved&&distance<6)return;
    d.moved=true;
    if(d.splash){
      setGuideLayer(d.id);
      const limit=value=>Math.max(0,Math.min(100,value));
      d.position={
        x:snapAxis(limit(100*((d.splash.x+d.splash.w/2)/scene.width+(event.clientX-d.startX)/d.width)),50,d.width),
        y:snapAxis(limit(100*((d.splash.y+d.splash.h/2)/scene.height+(event.clientY-d.startY)/d.height)),50,d.height)
      };
      setHandleDraft({field:'splashTransform',id:d.id,value:d.position});
      return;
    }
    if(d.initial) {
      const dx=(event.clientX-d.startX)/d.width*100,dy=(event.clientY-d.startY)/d.height*100;
      if(crop) {
        editImage(d.id,()=>panPhoto(d.initial,photoItem,dx*scene.width/100,dy*scene.height/100),'drag');
      }else{
        const min=d.initial.behindText?-maxImageSize:-50;
        const x=Math.max(min,Math.min(100,d.initial.x+dx)),y=Math.max(min,Math.min(100,d.initial.y+dy));
        const center=centerImage(d.initial,doc.format);
        setGuideLayer(d.id);
        editImage(d.id,()=>({...d.initial,x:snapAxis(x,center.x,d.width),y:snapAxis(y,center.y,d.height)}),'drag');
      }
      return;
    }
    let beforeId;
    if(d.source==='list') {
      const panel=event.currentTarget.closest('.panel'),bounds=panel.getBoundingClientRect();
      if(event.clientY<bounds.top+40)panel.scrollTop-=12;
      else if(event.clientY>bounds.bottom-40)panel.scrollTop+=12;
      const items=[...panel.querySelectorAll('[data-layer-id]')].map(el=>{const r=el.getBoundingClientRect();return {id:el.dataset.layerId,y:r.y,h:r.height};});
      beforeId=insertionBefore(items,d.id,event.clientY);
    } else {
      const r=event.currentTarget.getBoundingClientRect(),y=(event.clientY-r.top)/r.height*scene.height;
      beforeId=insertionBefore(scene.hits.filter(hit=>!hit.kind),d.id,y);
    }
    const order=reorderBlocks(doc.blocks,d.id,beforeId);
    if(order.some((b,i)=>locked(b.id)&&doc.blocks[i].id!==b.id)){d.target=d.id;setDropHint(null);return;}
    d.target=beforeId;
    const remaining=scene.hits.filter(hit=>!hit.kind&&hit.id!==d.id),before=remaining.find(hit=>hit.id===beforeId),last=remaining.at(-1);
    setDropHint({id:d.id,beforeId,source:d.source,y:before?before.y-10:last?last.y+last.h+10:0});
  }
  function dragEnd(event,cancel=false) {
    const d=drag.current;if(!d)return;
    if(!d.moved&&!cancel&&d.clickTarget!==d.id)setSelected(d.clickTarget);
    if(d.splash){
      if(d.position&&!cancel)setSplash(d.id,d.position);
      setHandleDraft(null);
    }
    if(d.moved&&!d.splash&&!d.initial&&!cancel)update(next=>({...next,blocks:reorderBlocks(next.blocks,d.id,d.target)}));
    if(cancel&&d.moved&&d.initial)editImage(d.id,()=>d.initial,'drag');
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current=null;setDeferInspector(false);setGuideLayer(null);setDropHint(null);history.current.lastKey='';
  }
  const movingHit=guideLayer&&scene.hits.find(hit=>hit.id===guideLayer);
  const onVerticalCenter=movingHit&&Math.abs(movingHit.x+movingHit.w/2-scene.width/2)<0.001;
  const onHorizontalCenter=movingHit&&Math.abs(movingHit.y+movingHit.h/2-scene.height/2)<0.001;
  const position=activeDoc.layout.position;
  const setPosition=(value,key='position')=>update(d=>{
    if(textGroupLocked)return d;
    d.layout.position=Math.max(0,Math.min(100,Math.round(value)));
    return d;
  },key);
  const textHit=activeBlock&&scene.hits.find(hit=>hit.id===selected);
  function textHandle(field) {
    if(!textHit||dropHint||locked(selected)||(field==='position'&&textGroupLocked))return null;
    const horizontal=field==='width',wholeGroup=field==='position';
    if(wholeGroup&&scene.textTravel<=0)return null;
    const min=horizontal?50:0,max=100,value=wholeGroup?position:activeBlock[field];
    const label=wholeGroup?'Flytta hela textgruppen':horizontal?'Textytans bredd':'Luft före texten';
    const x=textHit.x+textHit.w*(horizontal ? .5 : 1),y=textHit.y+textHit.h*(horizontal?1:.5);
    const clamp=v=>Math.max(min,Math.min(max,Math.round(v)));
    function commit(v,key){
      if(wholeGroup)setPosition(v,key);
      else update(d=>{const block=d.blocks.find(b=>b.id===selected);if(block)block[field]=v;return d;},key);
    }
    function start(e){
      if(e.button!==0||handleDrag.current)return;
      const overlay=e.currentTarget.parentElement.querySelector('.selection-overlay').getBoundingClientRect();
      const pixelScale=overlay.height/scene.height;
      const perUnit=horizontal?textHit.w/value*overlay.width/scene.width:
        pixelScale*(wholeGroup?scene.textTravel/100:scene.textScale);
      if(perUnit<=0)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      handleDrag.current={pointer:e.pointerId,start:horizontal?e.clientX:e.clientY,initial:value,value,perUnit};
    }
    function move(e){
      const drag=handleDrag.current;if(drag?.pointer!==e.pointerId)return;
      const delta=(horizontal?e.clientX:e.clientY)-drag.start;
      drag.value=clamp(drag.initial+delta/drag.perUnit);
      setHandleDraft({field,id:selected,value:drag.value});
    }
    function finish(e,apply){
      const drag=handleDrag.current;if(drag?.pointer!==e.pointerId)return;
      handleDrag.current=null;setHandleDraft(null);
      if(apply&&drag.initial!==drag.value)commit(drag.value,'');
    }
    function keyDown(e){
      if(e.key==='Escape'&&handleDrag.current){handleDrag.current=null;setHandleDraft(null);e.preventDefault();return;}
      const step=e.shiftKey?10:1;
      const values={Home:min,End:max,[horizontal?'ArrowLeft':'ArrowUp']:value-step,[horizontal?'ArrowRight':'ArrowDown']:value+step};
      if(!handleDrag.current&&Object.hasOwn(values,e.key)){e.preventDefault();commit(clamp(values[e.key]),wholeGroup?'position':selected+field);}
    }
    return h('button',{key:field,type:'button',role:'slider',className:'text-position-handle'+(horizontal?' width-handle':''),
      title:label,'aria-label':label,'aria-orientation':horizontal?'horizontal':'vertical','aria-valuemin':min,'aria-valuemax':max,
      'aria-valuenow':value,'aria-valuetext':wholeGroup?value+' % från översta läget':horizontal?value+' %':String(value),
      style:{left:`clamp(18px, ${100*(f.margin+x/scene.width*(f.w-2*f.margin))/f.w}%, calc(100% - 18px))`,
        top:`clamp(18px, ${100*(f.margin+y/scene.height*(f.h-2*f.margin))/f.h}%, calc(100% - 18px))`},
      onPointerDown:start,onPointerMove:move,onPointerUp:e=>finish(e,true),onLostPointerCapture:e=>finish(e,false),
      onPointerCancel:e=>finish(e,false),onKeyDown:keyDown
    },h('svg',{viewBox:'0 0 16 24','aria-hidden':true},h('path',{d:'M8 3v18M3 8l5-5 5 5M3 16l5 5 5-5'})));
  }
  const transformHit=(activeImage||activeSplash)&&scene.hits.find(hit=>hit.id===selected);
  function layerHandle(field){
    if(!transformHit||crop||locked(selected)||doc.type!=='message')return null;
    const image=doc.images.find(item=>item.id===selected);
    if(field==='rotation'&&!image)return null;
    const changes=value=>image&&field==='size'?resizeImageCentered(image,{size:value},doc.format):{[field]:value};
    return h(LayerHandle,{key:selected+field,field,hit:transformHit,layer:activeImage||activeSplash,scene,format:f,handleDrag,
      onPreview:value=>setHandleDraft({field:image?'imageTransform':'splashTransform',id:selected,value:changes(value)}),
      onCancel:()=>setHandleDraft(null),
      onCommit:value=>image?editImage(selected,layer=>({...layer,...changes(value)})):setSplash(selected,changes(value))});
  }
  const minImagePosition=activeImage?.behindText?-maxImageSize:-50;
  const showStartGuide=guideFirstLayer&&!focus&&!doc.blocks.length&&!doc.images.length&&!doc.splashes.length&&!doc.footer&&doc.theme==='none';
  const textInput=(label,key,rows=3)=>h(Field,{label},h('textarea',{rows,maxLength:160,value:price[key],onChange:e=>setPrice(key,e.target.value)}));
  function layerRow(layer,name,detail,icon){
    return h('div',{key:layer.id,className:'layer-row'+(selected===layer.id?' selected':'')},
      h('button',{className:'layer','aria-pressed':layer.id===selected,onClick:()=>setSelected(layer.id)},h(Icon,{name:icon}),h('span',null,h('strong',null,name),h('small',null,detail))),
      lockButton(layer.id,name));
  }
  const caption=h('div',{className:'section-title'},h('span',null,doc.type==='price'?'Erbjudandets innehåll':activeSplash?'Prissplash':activeBlock?{headline:'Rubrik',subtitle:'Underrubrik',body:'Brödtext'}[activeBlock.role]:activeImage?'Redigera bild' :'Redigera innehåll'),h(Icon,{name:doc.type==='price'?'text':activeImage?'image':'text'}));
  return h(R.Fragment,null,
    !designer&&h('header',{className:'brandbar'},h('div',{className:'brand'},h('img',{src:new URL('../../assets/logo.svg',import.meta.url).href,alt:'Jordnära'}),h('span',{className:'brand-divider'}),h('div',null,h('strong',null,'Skyltstudion'),h('small',null,'FRÅN IDÉ TILL BUTIK'))),h('span',{className:'local-badge'},h('span',{className:'status-dot'}),document.querySelector('meta[name=skyltstudion-test]')?'2.0 · Testversion':'2.0 · Lokal provversion'),h(Button,{className:'help-button',onClick:()=>setModal('help')},'Så funkar det')),
    !designer&&h('nav',{className:'documentbar','aria-label':'Skyltens verktyg'},
      h('div',{className:'document-actions'},h(Button,{icon:'plus',className:'confirm-yellow',onClick:()=>setModal('new')},'Ny skylt'),h(Button,{icon:'folder',onClick:openSaved},'Mina skyltar'),h(Button,{icon:'save',onClick:()=>openSave(),disabled:busy},'Spara skylten')),
      h('div',{className:'document-name'},h('strong',null,doc.name),h('small',{className:dirty?'unsaved':undefined},dirty?'Tillfällig skylt · inte sparad':'Sparad på den här datorn')),
      h('div',{className:'history-buttons'},h(Button,{icon:'undo',className:'icon-button',onClick:undo,disabled:!history.current.past.length,'aria-label':'Ångra',title:'Ångra'}),h(Button,{icon:'redo',className:'icon-button',onClick:redo,disabled:!history.current.future.length,'aria-label':'Gör om',title:'Gör om'})),
      h(Select,{value:doc.format,onChange:changeFormat,options:Object.entries(formats).map(([id,f])=>[id,f.name]),'aria-label':'Skyltformat'}),h(Button,{icon:'print',className:'primary',onClick:()=>setModal('print')},'Skriv ut / PDF')),
    h('main',{className:'workspace'+(focus?' focus-mode':'')},
      h('aside',{className:'left-panel panel','aria-label':'Skyltens upplägg'},
        designer&&h('div',{className:'designer-history'},h(Button,{icon:'undo',onClick:undo,disabled:!history.current.past.length},'Ångra'),h(Button,{icon:'redo',onClick:redo,disabled:!history.current.future.length},'Gör om'),h('a',{href:new URL('../bildbibliotek.html',import.meta.url).href,target:'_blank',rel:'noopener'},'Hantera bildbibliotek')),
        !designer&&h('div',{className:'panel-section layout-picker'},
          h('div',{className:'section-title',id:'layout-picker-title'},'Skyltens upplägg'),
          h('div',{className:'type-tabs',role:'group','aria-labelledby':'layout-picker-title'},
            h(Button,{'aria-pressed':doc.type==='price',onClick:()=>changeType('price')},'Pris & erbjudande'),
            h(Button,{'aria-pressed':doc.type==='message',onClick:()=>changeType('message')},'Eget budskap'))),
        doc.type==='message'?h('div',{className:'panel-section'},h('div',{className:'section-title'},'På din skylt',h('small',null,doc.blocks.length+' texter')),h('p',{className:'hint order-hint'},'Klicka på ett lager för att redigera det. Dra textraderna för att byta ordning.'),
          h('div',{className:'add-layer-actions'+(showStartGuide?' guide-target':'')},
          h(Button,{icon:'plus',className:'full subtle',onClick:()=>addBlock('body'),disabled:doc.blocks.length>=8},'Lägg till text'),
          h(Button,{icon:'image',className:'full subtle',onClick:()=>setModal('add-picture')},'Lägg till bild/grafik'),
          h(Button,{icon:'plus',className:'full confirm-yellow',onClick:addSplash},'Lägg till prissplash')),
          h('small',{className:'eyebrow layer-heading'},'Texter'),
          h('div',{className:'layer-list','aria-label':'Textordning'},doc.blocks.map((b,index)=>h('div',{key:b.id,'data-layer-id':b.id,className:'layer-row'+(selected===b.id?' selected':'')+(dropHint?.beforeId===b.id?' drop-before':'')+(dropHint?.id===b.id?' dragging':'')},
            h('button',{className:'layer','aria-pressed':selected===b.id,onClick:()=>setSelected(b.id),onPointerDown:e=>dragStart(e,b.id,'list'),onPointerMove:dragMove,onPointerUp:e=>dragEnd(e),onPointerCancel:e=>dragEnd(e,true),onKeyDown:e=>{if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();moveBlock(e.key==='ArrowUp'?-1:1,b.id);}},title:'Dra för att byta ordning. Alt + pil upp/ned fungerar också.'},h(Icon,{name:'grip'}),h('span',null,h('strong',null,{headline:'Rubrik',subtitle:'Underrubrik',body:'Brödtext'}[b.role]),h('small',null,b.text||'Tom text'))),
            lockButton(b.id,'text '+(index+1)),
            h('div',{className:'layer-order','data-order-control':true},h(Button,{className:'icon-button',disabled:index===0||locked(b.id)||locked(doc.blocks[index-1]?.id),onClick:()=>moveBlock(-1,b.id),'aria-label':'Flytta text '+(index+1)+' upp',title:'Flytta upp'},'↑'),h(Button,{className:'icon-button',disabled:index===doc.blocks.length-1||locked(b.id)||locked(doc.blocks[index+1]?.id),onClick:()=>moveBlock(1,b.id),'aria-label':'Flytta text '+(index+1)+' ned',title:'Flytta ned'},'↓')))),dropHint&&dropHint.beforeId===null&&h('div',{className:'drop-end','aria-hidden':true})),
          activeBlock&&!locked(selected)&&h('div',{className:'block-actions'},h(Button,{icon:'copy',className:'icon-button',disabled:doc.blocks.length>=8,'aria-label':'Duplicera text',onClick:()=>{const b={...activeBlock,id:uid()};update(d=>({...d,blocks:[...d.blocks,b]}));setSelected(b.id);}}),h(Button,{icon:'trash',className:'icon-button danger','aria-label':'Ta bort text',title:'Ta bort text (Delete)',onClick:removeSelectedLayer})),
          h('div',{className:'free-image-layer'},
            h('small',{className:'eyebrow layer-heading'},'Bilder'),
            doc.images.map((image,index)=>layerRow(image,'Bild '+(index+1),files.get(image.assetId)?.name,'image'))),
          h('div',{className:'free-image-layer'},h('small',{className:'eyebrow layer-heading'},'Prissplashar'),
            doc.splashes.map((layer,index)=>layerRow(layer,'Prissplash '+(index+1),layer.price.product,'spark'))),
          doc.layout.icon!=='none'&&h(Button,{className:'text-button',onClick:()=>update(d=>{d.layout.icon='none';return d;})},'Ta bort tidigare symbol')):
          h('div',{className:'panel-section'},h('div',{className:'section-title'},'Erbjudandets stil',lockButton('price','erbjudandet')),h('div',{className:'style-options'},h(Button,{disabled:locked('price'),className:doc.price.mode==='standard'?'chosen':'',onClick:()=>setPrice('mode','standard')},'Prisskylt'),h(Button,{disabled:locked('price'),className:doc.price.mode==='ad'?'chosen':'',onClick:()=>setPrice('mode','ad')},'Annonsvara')),h('p',{className:'hint'},'Skriv in pris och vara under Erbjudandets innehåll.')),
        h('section',{className:'panel-section sign-options','aria-labelledby':designer?'designer-background-title':'background-title'},
          h('h2',{className:'section-title',id:designer?'designer-background-title':'background-title'},doc.type==='price'||offerEditor?'Bakgrund & pynt':'Bakgrund'),
          h('div',{className:'background-options',role:'group','aria-label':'Bakgrundsfärg'},[['blue','Blå','#3d5980'],['white','Vit','#ffffff']].map(([id,label,color])=>
            h(Button,{key:id,className:doc.background===id?'chosen':'','aria-pressed':doc.background===id,onClick:()=>set('background',id)},
              h('span',{className:'color-dot',style:{background:color}}),label))),
          h('button',{className:'theme-current',onClick:openThemes},
            h('span',{className:'theme-mini',style:{background:doc.background==='blue'?'#3d5980':'#eef2f6'}},h(Icon,{name:'spark'})),
            h('span',null,h('strong',null,doc.campaign?.name||currentTheme.name),h('small',null,(hasDecoration?'Byt ':'Välj ')+backgroundLabel)),
            h(Icon,{name:'chevron'})),
          hasDecoration&&h(Button,{className:'text-button',onClick:()=>update(d=>({...d,theme:'none',campaign:null}))},'Ta bort bakgrundsmönster'),
          (doc.type==='price'||offerEditor)&&h(SplashPynt,{value:doc.splashStyle,onChange:v=>set('splashStyle',v),disabled:locked('price')})),
        !designer&&h('section',{className:'panel-section sign-options','aria-labelledby':'campaign-title'},
          h('h2',{className:'section-title',id:'campaign-title'},'Kampanjmallar'),
          h(Button,{className:'full',onClick:()=>setModal('campaigns')},'Välj kampanjmall'),
          hasCampaign(doc)&&h(Button,{className:'full',onClick:clearCampaign},'Ta bort kampanjmall från skylten'),
          h(Button,{className:'full',icon:'plus',onClick:()=>openDesigner()},'Skapa kampanjmall')),
        !designer&&h('div',{className:'local-note'},h(Icon,{name:'save'}),h('span',null,'Du väljer vad som sparas.',h('small',null,'Egna bilder stannar i den öppna skylten tills du sparar.')))),
      h('section',{className:'canvas-panel','aria-label':'Skylt och innehåll'},h('div',{className:'canvas-toolbar'},h('span',null,h('span',{className:'status-dot'}),'Din skylt'),h('span',{className:'format-tag'},f.name+' · ett original'),h(Button,{icon:'expand',className:'icon-button',onClick:()=>setFocus(!focus),'aria-label':focus?'Visa panelerna':'Fokusläge',title:focus?'Visa panelerna':'Fokusläge'})),
        h('div',{className:'editor-body'+(inspectorHidden?' inspector-hidden':'')},
        showStartGuide&&h('div',{className:'campaign-start-guide'},
          h('svg',{'aria-hidden':true,viewBox:'0 0 96 48',className:'guide-arrow'},h('path',{fill:'currentColor',d:'M0 24 30 1v15h61a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H30v15Z'})),
          h('p',null,h('strong',null,'Lägg till ditt första lager'),h('span',null,'Börja med en text, en bild eller en prissplash.'))),
        h('div',{className:'canvas-stage',ref:stage,onPointerDownCapture:rememberBlankPress,onPointerCancel:()=>{blankPress.current=null;},onClick:clearCanvasSelection},h('div',{className:'paper',style:{width:fit.w*zoom,height:fit.h*zoom}},h('svg',{viewBox:`0 0 ${f.w} ${f.h}`,width:'100%',height:'100%',role:'img','aria-label':'Din skylt i '+f.name},h('rect',{width:f.w,height:f.h,fill:'#ffffff'}),h('g',{transform:`translate(${f.margin} ${f.margin}) scale(${(f.w-2*f.margin)/scene.width})`,dangerouslySetInnerHTML:{__html:sceneMarkup(scene,designer?'design-preview':'preview')}})),
        doc.type==='message'&&h('svg',{className:'selection-overlay'+(!hasSelection?' no-selection':'')+(crop&&activeImage?' cropping':''),viewBox:`0 0 ${scene.width} ${scene.height}`,style:{left:`${f.margin/f.w*100}%`,top:`${f.margin/f.h*100}%`,width:`${(f.w-2*f.margin)/f.w*100}%`,height:`${(f.h-2*f.margin)/f.h*100}%`},onPointerDown:e=>dragStart(e),onPointerMove:dragMove,onPointerUp:e=>dragEnd(e),onPointerCancel:e=>dragEnd(e,true),onLostPointerCapture:e=>dragEnd(e,true)},scene.hits.map(hit=>h('rect',{key:hit.id,transform:rotationTransform(hit),'data-block':hit.id,'data-kind':hit.kind,x:hit.x,y:hit.y,width:hit.w,height:hit.h,rx:4,tabIndex:0,role:'button','aria-label':hit.kind==='splash'?'Markera prissplash '+(doc.splashes.findIndex(layer=>layer.id===hit.id)+1):hit.kind==='image'?'Markera bild '+(doc.images.findIndex(image=>image.id===hit.id)+1):'Markera '+(doc.blocks.find(b=>b.id===hit.id)?.role==='headline'?'rubrik':'text'),className:selected===hit.id?'selected-hit':'hit',vectorEffect:'non-scaling-stroke',onClick:()=>setSelected(hit.id),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected(hit.id);}if(['image','splash'].includes(hit.kind)&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
          e.preventDefault();setSelected(hit.id);
          const key=['ArrowLeft','ArrowRight'].includes(e.key)?'x':'y',delta=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
          if(hit.kind==='splash'){
            const midpoint=key==='x'?(hit.x+hit.w/2)/scene.width:(hit.y+hit.h/2)/scene.height;
            setSplash(hit.id,{[key]:Math.max(0,Math.min(100,midpoint*100+delta))},'nudge');
            return;
          }
          editImage(hit.id,image=>{
            if(crop&&selected===hit.id)return panPhoto(image,photoItem,key==='x'?delta*scene.width/100:0,key==='y'?delta*scene.height/100:0);
            return {...image,[key]:Math.max(image.behindText?-maxImageSize:-50,Math.min(100,image[key]+delta))};
          },'nudge');
        }}})),
          onVerticalCenter&&h('line',{className:'center-guide',x1:'50%',x2:'50%',y1:0,y2:'100%'}),
          onHorizontalCenter&&h('line',{className:'center-guide',x1:0,x2:'100%',y1:'50%',y2:'50%'}),
          dropHint&&h('g',{className:'canvas-drop-marker',pointerEvents:'none'},h('line',{x1:60,x2:940,y1:dropHint.y,y2:dropHint.y,stroke:'#ffb445',strokeWidth:3,vectorEffect:'non-scaling-stroke'}),h('rect',{x:340,y:dropHint.y-35,width:320,height:30,rx:6,fill:'#ffb445'}),h('text',{x:500,y:dropHint.y-14,textAnchor:'middle',fontSize:19,fill:'#172d46'},'Släpp texten här'))),
        textHandle(selected===doc.blocks[0]?.id?'position':'gap'),textHandle('width'),layerHandle('size'),layerHandle('rotation'))),
      h('aside',{className:'right-panel panel',ref:inspector,inert:inspectorHidden,'aria-hidden':inspectorHidden,'aria-label':'Redigera innehåll'},h('div',{className:'panel-section'},caption,
        locked(selected)?h('p',{className:'hint'},'Lagret är låst. Klicka på hänglåset för att redigera det.'):
        (doc.type==='price'||activeSplash)?h(R.Fragment,null,
          activeSplash&&controlGroup('Storlek och placering',
            h(Slider,{label:'Splashens storlek',min:10,max:100,suffix:' %',value:activeSplash.size,onChange:size=>setSplash(selected,{size},'size')}),
            h('p',{className:'hint'},'Dra prissplashen på skylten.')),
          doc.type==='price'&&price.mode==='standard'&&controlGroup('Rubrik',
            textInput('Rubrik','headline'),
            h(Field,{label:'Radbrytning'},h(Select,{value:price.lineMode,onChange:v=>setPrice('lineMode',v),options:[['auto','Automatisk'],['two','Två rader'],['one','En rad'],['manual','Mina radbrytningar']]}))),
          controlGroup('Vara',
            textInput('Varans namn','product',2)),
          controlGroup('Pris och enhet',
            ['bundle','pay-for'].includes(price.unit)&&h(Field,{label:'Antal kunden får'},h('input',{type:'number',min:1,max:9999,value:price.quantity,onChange:e=>setPrice('quantity',e.target.value)})),
            price.unit==='pay-for'?h(Field,{label:'Antal kunden betalar för'},h('input',{type:'number',min:1,max:9998,value:price.payQuantity,onChange:e=>setPrice('payQuantity',e.target.value)})):h(Field,{label:price.unit==='%'?'Procent':'Ditt pris',hint:price.unit!=='%'&&'Skriv 49,90 eller 49:90 – örena blir små och upphöjda.'},h('input',{className:'price-input',inputMode:'decimal',maxLength:16,value:price.price,onChange:e=>setPrice('price',e.target.value)})),
            h(Field,{label:'Typ av erbjudande / enhet'},h(Select,{value:price.unit,onChange:v=>setPrice('unit',v),options:[['kr/st','Kronor per styck'],['kr/kg','Kronor per kilo'],['kr/förp','Kronor per förpackning'],['kr/par','Kronor per par'],['kr/l','Kronor per liter'],['kr/m','Kronor per meter'],['kr','Kronor'],['%','Procent'],['bundle','Flera för ett pris'],['pay-for','Köp flera, betala för färre']]})),
            doc.type==='price'&&h('label',{className:'checkbox'},h('input',{type:'checkbox',checked:price.showOriginal,onChange:e=>setPrice('showOriginal',e.target.checked)}),'Visa ordinarie pris'),
            doc.type==='price'&&h('label',{className:'checkbox'},h('input',{type:'checkbox',checked:price.showRecommended,onChange:e=>setPrice('showRecommended',e.target.checked)}),'Visa rekommenderat pris'),
            doc.type==='price'&&(price.showOriginal||price.showRecommended)&&h('div',{className:'two-fields'},
              h(Field,{label:price.showRecommended?'Rekommenderat pris':'Ordinarie pris'},h('input',{inputMode:'decimal',maxLength:16,
                value:price.showRecommended?price.recommended:price.original,onChange:e=>setPrice(price.showRecommended?'recommended':'original',e.target.value)})),
              h(Field,{label:'Enhet'},h(Select,{'aria-label':price.showRecommended?'Enhet för rekommenderat pris':'Enhet för ordinarie pris',value:price.showRecommended?price.recommendedUnit:price.originalUnit,
                onChange:v=>setPrice(price.showRecommended?'recommendedUnit':'originalUnit',v),options:comparisonUnits})))),
          controlGroup('Splashfärg',
            h('div',{className:'field'},h('span',{className:'label'},'Färg på splashen'),h('div',{className:'swatches'},[['#d2232a','Röd'],['#ffb445','Gul'],['#d6f2f5','Ljusblå']].map(([value,label])=>h('button',{key:value,style:{background:value},className:price.color===value?'swatch selected':'swatch',onClick:()=>setPrice('color',value),'aria-label':label,'aria-pressed':price.color===value},price.color===value&&h(Icon,{name:'check'})))))),
          activeSplash&&h(SplashPynt,{value:activeSplash.splashStyle,onChange:v=>setSplash(selected,{splashStyle:v})}),
          activeSplash&&h(Button,{icon:'trash',className:'text-button danger',onClick:removeSelectedLayer},'Ta bort prissplash')):
        activeBlock?h(R.Fragment,null,
          controlGroup('Textinnehåll',
            h(Field,{label:'Text'},h('textarea',{rows:5,maxLength:2000,value:activeBlock.text,onChange:e=>setBlock('text',e.target.value)}))),
          controlGroup('Typografi',
            h(Field,{label:'Textens stil'},h(Select,{value:activeBlock.role,onChange:v=>setBlock('role',v),options:[['headline','Rubrik · Cooper Black'],['subtitle','Underrubrik · Cooper Medium'],['body','Brödtext · Roboto']]})),
            h(Slider,{label:'Textstorlek',value:activeBlock.size,min:40,max:180,suffix:' %',onChange:v=>setBlock('size',v)}),h('p',{className:'hint'},'100 % är rekommenderad storlek. Ditt val följer med när du byter skyltformat.'),
            h(Slider,{label:'Radavstånd',value:activeBlock.leading,min:1,max:2,step:.05,onChange:v=>setBlock('leading',v)})),
          controlGroup('Textjustering',
            h('div',{className:'field'},h('span',{className:'label'},'Textjustering'),h('div',{className:'alignment-buttons',role:'group','aria-label':'Textjustering'},[
              ['auto','Anpassa textjusteringen efter bilden'],['left','Vänsterställ','alignLeft'],
              ['center','Centrera text','alignCenter'],['right','Högerställ','alignRight']
            ].map(([value,label,icon])=>h(Button,{key:value,icon,className:textAlignment(activeBlock)===value?'chosen':'',
              'aria-label':label,title:label,'aria-pressed':textAlignment(activeBlock)===value,onClick:()=>setTextAlignment(value)},value==='auto'?'Auto':null))))),
          doc.format==='a5-landscape'&&h('fieldset',{className:'icon-choices frame-placement'},
            h('legend',null,'Textrutans placering'),
            h('div',null,[['left','Vänster','frameLeft'],['center','Mitten','frameCenter'],['right','Höger','frameRight']].map(([value,label,icon])=>{
              const chosen=scene.typography?.find(b=>b.id===selected)?.placement===value;
              return h(Button,{key:value,icon,'aria-pressed':chosen,className:chosen?'chosen':'',onClick:()=>setBlock('frameAlign',value)},label);
            })),
            activeBlock.width===100&&h('p',{className:'hint'},'Rutan har full bredd. Dra i handtaget nedtill för att göra den smalare.')),
          controlGroup('Textfärg',
            h('div',{className:'field'},h('span',{className:'label'},'Textfärg'),h('div',{className:'text-swatches',role:'group','aria-label':'Textfärg'},[['default',doc.background==='white'?'Svart':'Vit',doc.background==='white'?'#000000':'#ffffff'],['red','Röd','#d2232a'],...(doc.background==='white'?[]:[['yellow','Gul','#ffb445'],['lightblue','Ljusblå','#d6f2f5']])].map(([value,label,color])=>{const actual=doc.background==='white'&&['yellow','lightblue'].includes(activeBlock.color)?'default':activeBlock.color;return h('button',{key:value,type:'button',className:'text-swatch'+(actual===value?' selected':''),style:{background:color,color:['#000000','#d2232a'].includes(color)?'#fff':'#172d46'},'aria-label':label,title:label,'aria-pressed':actual===value,onClick:()=>setBlock('color',value)},actual===value&&h(Icon,{name:'check'}));}))))):
        activeImage?h('div',{className:'image-inspector'},
          h('div',{className:'image-modes',role:'group','aria-label':'Redigeringsläge'},
            [[false,'Placera bilden','move'],[true,'Beskär fotot','crop']].map(([mode,label,icon])=>
              h(Button,{key:label,icon,'aria-pressed':crop===mode,onClick:()=>setCrop(mode)},label))),
          crop?h('section',{className:'crop-tools','aria-label':'Bildutsnitt'},
            h('p',{className:'crop-instruction'},'Dra fotot inuti ramen för att välja utsnitt.'),
            h(Slider,{label:'Zooma fotot',min:100,max:300,step:5,suffix:' %',value:Math.round(activeImage.zoom*100),onChange:v=>setImage('zoom',v/100)}),
            photoItem&&photoItem.photo.w-photoItem.w>.001&&h(Slider,{label:'Utsnitt i sidled',min:0,max:100,value:Math.round(activeImage.focusX),suffix:' %',onChange:v=>setImage('focusX',v)}),
            photoItem&&photoItem.photo.h-photoItem.h>.001&&h(Slider,{label:'Utsnitt i höjdled',min:0,max:100,value:Math.round(activeImage.focusY),suffix:' %',onChange:v=>setImage('focusY',v)}),
            activeImage.zoom===1&&h('p',{className:'hint'},'Zooma in för att kunna flytta fotot åt alla håll.'),
            h(Button,{className:'crop-done',icon:'check',onClick:()=>setCrop(false)},'Klar med beskärning')):
          h(R.Fragment,null,
            controlGroup('Bild och text',
              h('fieldset',{className:'icon-choices'},h('legend',null,'Hur ska texten placeras?'),
                h('div',null,[[false,'Lämna plats åt bilden'],[true,'Låt bilden ligga bakom texten']].map(([behind,label])=>
                  h(Button,{key:label,'aria-pressed':Boolean(activeImage.behindText)===behind,
                    className:Boolean(activeImage.behindText)===behind?'chosen':'',onClick:()=>setImage('behindText',behind)},
                    h('svg',{'aria-hidden':true,viewBox:'0 0 24 24',fill:'currentColor'},
                      h('rect',{x:2,y:4,width:behind?16:9,height:14,rx:1,opacity:.35}),
                      h('path',{d:behind?'M6 8h16M6 13h16M6 18h13':'M14 6h8M14 11h8M14 16h6M2 21h20',stroke:'currentColor',strokeWidth:1.8})),
                    label)))),
              h('p',{className:'hint'},activeImage.behindText?'Dra bilden fritt. Texten ligger kvar.':'Dra bilden åt sidan så får texten plats bredvid.')),
            controlGroup('Bildram',
              h(ImageShapePicker,{value:activeImage.shape,onChange:v=>setImage('shape',v)}),
              h(Slider,{label:'Formens storlek',min:15,max:maxImageSize,value:Math.round(activeImage.size),suffix:' %',onChange:v=>setImage('size',v)}),
              h('details',{className:'image-details'},h('summary',null,'Rotera ramen',h('span',null,(activeImage.rotation??0)+'°')),
                h(RotationControl,{value:activeImage.rotation,onChange:v=>setImage('rotation',v)}))),
            controlGroup('Placering',
              h('h3',null,'Placering på skylten'),
              h('p',{className:'hint'},'Dra ramen på skylten eller välj en placering.'),
              h('div',{className:'image-positions'},[['top','Upptill'],['bottom','Nedtill'],['center','Centrera'],['corner','Nedre högra hörnet']].map(([id,label])=>
                h(Button,{key:id,onClick:()=>editImage(selected,(image,format)=>placeImage(image,format,id))},label))),
              h('details',{className:'image-details'},h('summary',null,'Finjustera placering'),
                h(Slider,{label:'Placering vänster / höger',min:Math.min(minImagePosition,Math.floor(activeImage.x)),max:Math.max(100,Math.ceil(activeImage.x)),value:Math.round(activeImage.x),suffix:' %',onChange:v=>setImage('x',v)}),
                h(Slider,{label:'Placering upp / ned',min:Math.min(minImagePosition,Math.floor(activeImage.y)),max:Math.max(100,Math.ceil(activeImage.y)),value:Math.round(activeImage.y),suffix:' %',onChange:v=>setImage('y',v)})))),
          controlGroup('Bildfil',
            h('div',{className:'image-file-actions'},
              h(Button,{icon:'image',onClick:()=>setModal('replace-picture')},'Byt bild'),
              h(Button,{icon:'trash',className:'text-button danger',title:'Ta bort bilden (Delete)',onClick:removeSelectedLayer},'Ta bort bilden')))):
        null),
        h('div',{className:'footer-field'},h('details',null,h('summary',null,'Lägg till en liten extrarad'),h('input',{'aria-label':'Extrarad',value:doc.footer,maxLength:140,placeholder:'Till exempel: Gäller så långt lagret räcker',onChange:e=>set('footer',e.target.value)}))))),
        h('div',{className:'canvas-bottom'},h('span',null,doc.type==='message'?'Klicka på en text eller bild för att ändra den.':'Texten anpassas efter ditt erbjudande.'),h('div',{className:'zoom-tools'},h(Button,{onClick:()=>setZoom(1)},'Visa hela'),h(Select,{value:zoom,onChange:v=>setZoom(Number(v)),options:[[1,'100 %'],[1.25,'125 %'],[1.5,'150 %'],[2,'200 %']],'aria-label':'Förhandsvisningens zoom'}))),
        (scene.error||scene.warnings.length>0)&&h('div',{className:scene.error?'canvas-notice error':'canvas-notice',role:'status'},scene.error||scene.warnings.join(' ')))),
    (modal==='add-picture'||modal==='replace-picture')&&h(PicturePicker,{multiple:modal==='add-picture',onUpload:designer?readDesignerPicture:readPicture,accept:designer?'image/jpeg,image/png,image/webp,image/svg+xml,.svg':undefined,
      title:modal==='replace-picture'?'Byt bild':'Lägg till bild/grafik',
      placeLabel:modal==='replace-picture'?'Ersätt markerad bild':'Placera i layout',
      onPick:(pictures,fromLibrary)=>insertPictures(pictures,fromLibrary,modal==='replace-picture'?selected:null),onClose:()=>setModal(null)}),
    h('input',{ref:importInput,type:'file',accept:'.json,.skylt',hidden:true,onChange:importFile}),
    toast&&h('div',{className:'toast',role:'status'},toast,h(Button,{icon:'close',className:'icon-button',onClick:()=>setToast(''),'aria-label':'Stäng meddelande'})),
    busy&&h('div',{className:'busy',role:'status'},'Ett ögonblick…'),
    modal==='design-campaign'&&h(CampaignDesigner,{files:campaignSource.assets,font,record:campaignSource.record,Editor:App,Icon,onClose:()=>setModal(null),onSaved:message=>{setModal(null);notify(message);}}),
    modal==='campaigns'&&h(CampaignGallery,{doc,files,font,onClose:()=>setModal(null),onEdit:openDesigner,onApply:applyCampaignEntry,onLegacy:()=>setModal('legacy-builder')}),
    modal==='legacy-builder'&&h(TemplateEditor,{doc:doc.alternateLayout||doc.campaignOffer?removeCampaign(doc):doc,files,font,onClose:()=>setModal(null),onApply:(campaign,graphics)=>{
      applyCampaignEntry({doc:applyDecoration(campaign.elements.length?campaign:null,doc),files:graphics});
    }}),
    modal==='themes'&&h(Dialog,{title:'Välj '+backgroundLabel,wide:true,onClose:()=>setModal(null)},h('div',{className:'gallery-tools'},h('div',{className:'filter-tabs'},['Alla',...new Set(themes.map(t=>t.category))].map(c=>h(Button,{key:c,className:category===c?'chosen':'',onClick:()=>setCategory(c)},c))),h('input',{type:'search',placeholder:'Sök bakgrund…','aria-label':'Sök bakgrund',value:search,onChange:e=>setSearch(e.target.value)})),h('div',{className:'theme-gallery'},themes.filter(t=>(category==='Alla'||t.category===category)&&t.name.toLowerCase().includes(search.toLowerCase())).map(t=>{const d={...doc,campaign:null,theme:t.id};return h('button',{key:t.id,className:'theme-card'+(themeDraft===t.id?' chosen':''),onClick:()=>setThemeDraft(t.id),'aria-pressed':themeDraft===t.id},h('div',{className:'theme-preview',dangerouslySetInnerHTML:{__html:signSVG(compose(d,font,files,{offerEditor}),d,'theme-'+t.id)}}),h('strong',null,t.name),h('small',null,t.category),themeDraft===t.id&&h('span',{className:'card-check'},h(Icon,{name:'check'})));})),h('div',{className:'dialog-actions'},h(Button,{onClick:()=>setModal(null)},'Avbryt'),h(Button,{className:'confirm-yellow',onClick:()=>{update(d=>({...d,theme:themeDraft,campaign:null}));setModal(null);}},'Använd bakgrund'))),
    modal==='save'&&h(Dialog,{title:copySave?'Spara en kopia':'Spara skylten',onClose:()=>setModal(null)},h('p',{className:'dialog-intro'},'Skylten sparas med alla bilder i Mina skyltar på den här datorn.'),h(Field,{label:'Skyltens namn'},h('input',{autoFocus:true,maxLength:100,value:saveName,onChange:e=>setSaveName(e.target.value)})),h('div',{className:'dialog-actions'},h(Button,{onClick:()=>setModal(null)},'Avbryt'),h(Button,{className:'primary',icon:'save',disabled:busy||!saveName.trim(),onClick:doSave},copySave?'Spara kopia':'Spara skylten')),!copySave&&h(Button,{className:'text-button',onClick:()=>setCopySave(true)},'Spara som en ny kopia istället')),
    modal==='saved'&&h(Dialog,{title:'Mina skyltar',wide:true,onClose:()=>setModal(null)},h('div',{className:'gallery-tools'},h('p',{className:'hint'},'Sparat i den här webbläsaren på den här datorn.'),h('input',{type:'search',placeholder:'Sök bland dina skyltar…','aria-label':'Sök sparade skyltar',value:search,onChange:e=>setSearch(e.target.value)})),saved.length===0?h('div',{className:'empty-gallery'},h(Icon,{name:'folder'}),h('h3',null,'Här får dina favoriter bo.'),h('p',null,'När en skylt blir riktigt bra, välj Spara skylten. Då finns den här till nästa gång.'),h(Button,{icon:'save',onClick:()=>openSave()},'Spara den aktuella skylten')):h('div',{className:'saved-gallery'},saved.filter(r=>r.name.toLowerCase().includes(search.toLowerCase())).map(r=>h('article',{key:r.id,className:'saved-card'},h('button',{className:'saved-open',onClick:()=>run(async()=>{if(!mayReplace())return;const d=normalizeDocument(r.document);replace(d,await verifyAssets(d,r.assets),true);})},h('img',{src:r.thumbnail,alt:r.name}),h('strong',null,r.name),h('small',null,formats[r.document.format]?.name+' · '+new Date(r.updated).toLocaleDateString('sv-SE'))),h('div',{className:'saved-actions'},h(Button,{icon:'copy',onClick:()=>run(async()=>{if(!mayReplace())return;const d=normalizeDocument(r.document);d.id=uid();d.name+=' – kopia';replace(d,await verifyAssets(d,r.assets));})},'Gör en kopia'),h(Button,{icon:'trash',className:'icon-button','aria-label':'Ta bort '+r.name,onClick:()=>run(async()=>{if(window.confirm('Ta bort ”'+r.name+'” från Mina skyltar?')){await deleteRecord(r.id);setSaved(await listSaved());}})}))))),h('div',{className:'dialog-actions'},h(Button,{icon:'download',onClick:downloadProject},'Hämta aktuell skyltfil'),h(Button,{icon:'folder',onClick:()=>importInput.current.click()},'Öppna skyltfil'))),
    modal==='new'&&h(NewSignDialog,{onClose:()=>setModal(null),onCreate:(type,format)=>{
      if(mayReplace())replace({...newDocument(type),format},new Map(),false,false);
    }}),
    modal==='print'&&h(Dialog,{title:'Dags att skriva ut',wide:true,onClose:()=>setModal(null)},h('div',{className:'print-layout'},h('div',{className:'print-preview',dangerouslySetInnerHTML:{__html:sheetSVG(scene,doc,placement,cuts)}}),h('div',{className:'print-controls'},h('h3',null,f.name),h(PrintPlacements,{format:doc.format,value:placement,onChange:setPlacement}),sheetPlan(doc.format,placement).cuts&&h('label',{className:'checkbox'},h('input',{type:'checkbox',checked:cuts,onChange:e=>setCuts(e.target.checked)}),'Visa skärmarkeringar'),h('p',{className:'print-tip'},`Papper: ${sheetPlan(doc.format,placement).w} × ${sheetPlan(doc.format,placement).h} mm. Välj faktisk storlek / 100 % och stäng av sidhuvud och sidfot.`),scene.error&&h('p',{className:'error'},scene.error),h(Button,{icon:'download',className:'primary full',disabled:busy||!!scene.error,onClick:()=>run(async()=>download(new Blob([await makePDF(scene,doc,placement,cuts)],{type:'application/pdf'}),`${doc.name}-${doc.format}.pdf`))},'Spara som PDF'),h(Button,{icon:'print',className:'full',disabled:busy||!!scene.error,onClick:()=>run(()=>printSheet(scene,doc,placement,cuts))},'Skriv ut direkt'),h('p',{className:'hint'},'PDF och utskrift sparar inte skylten i Mina skyltar.')))),
    modal==='help'&&h(Dialog,{title:'En skylt på några minuter',onClose:()=>setModal(null)},h('ol',{className:'help-list'},h('li',null,h('strong',null,'Välj vad du vill säga.'),h('p',null,'Pris & erbjudande för prisskyltar och Annonsvara. Eget budskap för allt annat.')),h('li',null,h('strong',null,'Gör skylten till din.'),h('p',null,'Klicka på en text i förhandsvisningen. Justera storlek, radavstånd och placering till höger. Lägg till en bild eller grafik och välj bakgrund.')),h('li',null,h('strong',null,'Välj format när du vill.'),h('p',null,'Innehållet följer med från A4 till affisch. Skriv ut / PDF visar hur hela utskriftsarket blir.'))),h('div',{className:'print-tip'},'Tillfälliga skyltar och bilder försvinner om sidan laddas om eller stängs. Välj Spara skylten för att behålla dem på den här datorn, eller hämta en skyltfil för att flytta dem.')));
}
try {
  const font=await loadFonts(parseFont);
  // Keep serialization finite for the inherited outline engine at all scales.
  for(const f of [font,font.messageFonts.subtitle,font.messageFonts.body]) {const original=f.getPath.bind(f);f.getPath=(...args)=>{const p=original(...args);p.toPathData=()=>outlineData(p);return p;};}
  ReactDOM.createRoot(document.getElementById('root')).render(h(App,{font}));
} catch(error) {document.getElementById('root').textContent='Skyltstudion kunde inte starta: '+error.message+'. Öppna via den lokala servern enligt README.';console.error(error);}
