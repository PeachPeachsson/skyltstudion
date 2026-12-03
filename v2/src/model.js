import {checkCampaign} from './campaign.js';
import {defaults,normalize as normalizePrice} from '../vendor/engine.js';
export const formats = {
  a4:{name:'A4',w:210,h:297,margin:6},
  a5:{name:'A5',w:148,h:210,margin:4},
  'a5-landscape':{name:'A5 liggande',w:210,h:148,margin:4},
  a6:{name:'A6',w:105,h:148,margin:3},
  '50x70':{name:'50 × 70 cm',w:500,h:700,margin:10},
  '70x100':{name:'70 × 100 cm',w:700,h:1000,margin:10}
};
export const imageShapes = [
  ['original','Hela bilden'], ['circle','Cirkel'], ['square','Kvadrat med raka hörn'],
  ['rounded','Mjuk rektangel'], ['organic','Organisk form']
];
export const maxImageSize = 110;
export const themes = [
  {id:'none',name:'Enfärgad',category:'Året runt'},
  {id:'primary-pattern',name:'Primärmönster',category:'Året runt'},
  {id:'flowers',name:'Sommarblommor',category:'Sommar'},
  {id:'snowfall',name:'Snöfall',category:'Jul & vinter'},
  {id:'winter-frame',name:'Vinterram',category:'Jul & vinter'},
];
export const splashStyles=[
  {id:'none',name:'Inget'},
  {id:'classic',name:'Klassiskt',asset:'decoration'},
  {id:'wow',name:'Wow',asset:'wow'},
  {id:'glitter',name:'Glitter',asset:'glitter'}
];
export const clone = value => structuredClone(value);
export const uid = () => crypto.randomUUID();
export function textAlignment(block) {
  return block.align==='center'&&block.autoAlign!==false?'auto':block.align;
}
export function block(role='body',text='Skriv din text här') {
  return {id:uid(),role,text,size:100,leading:role==='headline'?1.1:1.35,gap:36,align:'center',color:'default',width:100};
}
export const comparisonUnits=['kr/st','kr/kg','kr/förp','kr/par','kr/l','kr/m','kr'];
const recommendedDefaults={showRecommended:false,recommended:'',recommendedUnit:'kr/st'};
const splashFields={mode:'standard',headline:'',original:'',showOriginal:false};
export function newSplash() {
  return {id:uid(),x:50,y:50,size:40,splashStyle:'none',price:{...defaults,...splashFields}};
}
export function newDocument(type='price') {
  return {version:2,id:uid(),name:'Min nya skylt',type,format:'a4',background:'blue',theme:'none',splashStyle:'classic',themeVersion:1,
    price:{...defaults,...recommendedDefaults,mode:'standard'},
    blocks:[block('headline','Här är ett viktigt budskap!'),block('body','Skriv det som kunderna behöver veta.')],
    layout:{position:45,icon:'none'},images:[],splashes:[],variants:{},footer:''};
}
export function switchFormat(doc,format) {
  if(!formats[format]) throw Error('Okänt skyltformat.');
  if(doc.format===format) return doc;
  const d=clone(doc);
  const current={layout:clone(d.layout),blocks:Object.fromEntries(d.blocks.map(({id,text,...style})=>[id,style])),images:clone(d.images),splashes:d.splashes.map(({id,x,y,size})=>({id,x,y,size}))};
  d.variants[d.format]=current;
  const previous=d.variants[format];
  if(previous) {
    d.layout=clone(previous.layout);
    d.splashes=d.splashes.map(layer=>({...layer,...previous.splashes?.find(saved=>saved.id===layer.id)}));
    d.blocks=d.blocks.map(b=>({...b,...previous.blocks[b.id],id:b.id,text:b.text,role:b.role}));
  }
  const landscape=formats[format].w>formats[format].h;
  const turned=landscape!==(formats[d.format].w>formats[d.format].h);
  d.images=d.images.map(image=>{
    const saved=previous?.images.find(layer=>layer.id===image.id);
    if(saved) return {...saved,assetId:image.assetId,ratio:image.ratio,behindText:image.behindText,
      ...(saved.assetId!==image.assetId?{zoom:image.zoom,focusX:image.focusX,focusY:image.focusY}:{})};
    if(turned&&d.images.length===1&&!image.behindText)
      return {...image,x:landscape?4:25,y:landscape?27:14,size:landscape?58:50};
    return image;
  });
  d.format=format;
  return d;
}
export function sheetPlan(format,placement='single') {
  const f=formats[format];
  if(format==='a5'&&placement==='center') return {w:210,h:297,copies:[{x:31,y:43.5}],cuts:true};
  if(format==='a5'&&placement==='two') return {w:297,h:210,copies:[{x:.5,y:0},{x:148.5,y:0}],cuts:true};
  if(format==='a6'&&placement==='four') return {w:210,h:297,copies:[{x:0,y:.5},{x:105,y:.5},{x:0,y:148.5},{x:105,y:148.5}],cuts:true};
  return {w:f.w,h:f.h,copies:[{x:0,y:0}],cuts:false};
}
export function normalizeDocument(input) {
  if(!input||input.version!==2||!formats[input.format]||!['price','message'].includes(input.type)) throw Error('Filen är ingen giltig 2.0-skylt.');
  const {alternateLayout,campaignBase,otherOrientation,...fields}=input;
  const d=clone(fields);
  const price={...recommendedDefaults,...d.price};
  if(typeof price.showRecommended!=='boolean'||typeof price.recommended!=='string'||price.recommended.length>16||!comparisonUnits.includes(price.recommendedUnit))
    throw Error('Ogiltiga inställningar för rekommenderat pris.');
  d.price={...normalizePrice(d.price),showRecommended:price.showRecommended,recommended:price.recommended,recommendedUnit:price.recommendedUnit};
  if(price.showRecommended)d.price.showOriginal=false;
  d.lockedLayers ??= [];
  if(!Array.isArray(d.lockedLayers)||d.lockedLayers.some(id=>typeof id!=='string'))throw Error('Ogiltiga lagerlås.');
  if(d.campaign)checkCampaign(d.campaign);
  const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
  const legacyPynt=splashStyles.some(style=>style.asset&&style.id===d.theme)?d.theme:'none';
  if(legacyPynt!=='none')d.theme='none';
  d.splashStyle??=d.campaign?'none':legacyPynt;
  const validPynt=value=>splashStyles.some(style=>style.id===value);
  if(!validPynt(d.splashStyle))throw Error('Ogiltigt splashpynt.');
  if(!['blue','white'].includes(d.background)||!themes.some(t=>t.id===d.theme)||d.themeVersion!==1) throw Error('Skyltens tema stöds inte av denna version.');
  if(typeof d.name!=='string'||d.name.length>100||!Array.isArray(d.blocks)||d.blocks.length>8) throw Error('Ogiltig skyltfil.');
  if(new Set(d.blocks.map(b=>b.id)).size!==d.blocks.length) throw Error('Textblocken har dubbla identiteter.');
  for(const b of d.blocks) if(typeof b.id!=='string'||typeof b.text!=='string'||b.text.length>2000||!['headline','subtitle','body'].includes(b.role)||!finite(b.size,40,180)||!finite(b.leading,1,2)||!finite(b.gap,0,100)||!finite(b.width,50,100)||!['left','center','right'].includes(b.align)||(b.frameAlign!==undefined&&!['left','center','right'].includes(b.frameAlign))||!['default','red','yellow','lightblue'].includes(b.color)) throw Error('Textblockets inställningar är ogiltiga.');
  if(!d.layout||!finite(d.layout.position,0,100)||!['none','warning','arrow-left','arrow-right','arrow-up','arrow-down'].includes(d.layout.icon)) throw Error('Ogiltig textplacering.');
  // Older 2.0 signs and their format variants used a single unnamed photo.
  if(d.images===undefined) d.images=d.image?[{...d.image,id:'image'}]:[];
  delete d.image;
  if(!Array.isArray(d.images)) throw Error('Ogiltiga bildlager.');
  const ids=new Set(d.blocks.map(b=>b.id));
  for(const image of d.images) {
    if(!image||typeof image.id!=='string'||!image.id||ids.has(image.id)) throw Error('Ogiltigt bildlager.');
    ids.add(image.id);
    if(image.behindText!==undefined&&typeof image.behindText!=='boolean') throw Error('Ogiltigt val för bildens textanpassning.');
    if(image.ratio!==undefined&&(!Number.isFinite(image.ratio)||image.ratio<=0)) throw Error('Ogiltiga bildproportioner.');
    if(!imageShapes.some(([id])=>id===image.shape)||typeof image.assetId!=='string'||!finite(image.x,-200,200)||!finite(image.y,-200,200)||!finite(image.size,15,maxImageSize)||!finite(image.rotation??0,-180,180)||!finite(image.zoom,1,3)||!finite(image.focusX,0,100)||!finite(image.focusY,0,100)) throw Error('Bildens inställningar är ogiltiga.');
  }
  const validSplashBox=b=>b&&typeof b.id==='string'&&b.id&&finite(b.x,0,100)&&finite(b.y,0,100)&&finite(b.size,10,100);
  if(d.splashes===undefined)d.splashes=[];
  if(!Array.isArray(d.splashes))throw Error('Ogiltiga prissplashar.');
  for(const splash of d.splashes) {
    if(!validSplashBox(splash)||ids.has(splash.id))throw Error('Ogiltig prissplash.');
    ids.add(splash.id);
    splash.splashStyle??=d.campaign?'none':legacyPynt;
    if(!validPynt(splash.splashStyle))throw Error('Ogiltigt splashpynt.');
    splash.price=normalizePrice({...splash.price,...splashFields});
  }
  if(typeof d.footer!=='string'||d.footer.length>140) throw Error('Ogiltig extrarad.');
  if(!d.variants||typeof d.variants!=='object'||Array.isArray(d.variants)) d.variants={};
  for(const [key,v] of Object.entries(d.variants)) {
    if(!formats[key]||!v||typeof v.blocks!=='object') throw Error('Ogiltig sparad formatvariant.');
    const check=normalizeDocument({...d,format:key,layout:v.layout,images:v.images,image:v.image,blocks:d.blocks.map(b=>({...b,...v.blocks[b.id],id:b.id,text:b.text})),variants:{}});
    const boxes=v.splashes??[];
    if(!Array.isArray(boxes)||!boxes.every(validSplashBox))throw Error('Ogiltig placering för prissplash.');
    d.variants[key]={layout:check.layout,images:check.images,splashes:boxes.map(({id,x,y,size})=>({id,x,y,size})),blocks:Object.fromEntries(check.blocks.map(({id,text,...style})=>[id,style]))};
  }
  if(otherOrientation){
    if(otherOrientation.otherOrientation||otherOrientation.alternateLayout||otherOrientation.campaignBase||
      otherOrientation.type!==d.type||(otherOrientation.format==='a5-landscape')===(d.format==='a5-landscape'))
      throw Error('Ogiltig formatvariant i kampanjmallen.');
    d.otherOrientation=normalizeDocument(otherOrientation);
  }
  if(alternateLayout) {
    if(alternateLayout.alternateLayout||alternateLayout.type===d.type)throw Error('Ogiltig kampanjvariant.');
    d.alternateLayout=normalizeDocument(alternateLayout);
  }
  if(campaignBase){
    if(campaignBase.campaignBase||campaignBase.campaign||campaignBase.alternateLayout||campaignBase.campaignOffer)
      throw Error('Ogiltig grundlayout för kampanjmallen.');
    d.campaignBase=normalizeDocument(campaignBase);
  }
  return d;
}
