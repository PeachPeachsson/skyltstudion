import {rotatedBounds} from './rotation.js';
import {pathModule} from '../vendor/engine.js';
import {loadImage, readPicture} from './storage.js';

export const orientation = format => format === 'a5-landscape' ? 'landscape' : 'portrait';
export const blankCampaign = () => ({name:'Ny kampanj', elements:[]});
export function element(assetId, name) {
  const box = {x:10,y:15,width:32,overlap:0,rotation:0};
  return {id:crypto.randomUUID(),assetId,name,role:'decor',portrait:{...box},landscape:{...box}};
}
export function checkCampaign(c) {
  if (!c || typeof c.name!=='string' || !c.name.trim() || c.name.length>100 || !Array.isArray(c.elements) || c.elements.length>12) throw Error('Ogiltig kampanjmall.');
  if(new Set(c.elements.map(e=>e.id)).size!==c.elements.length || c.elements.filter(e=>e.role==='band').length>1) throw Error('Ogiltig lagerordning.');
  const valid=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
  for(const e of c.elements) {
    if(typeof e.id!=='string'||typeof e.name!=='string'||typeof e.assetId!=='string'||!['decor','band'].includes(e.role))throw Error('Ogiltigt grafikelement.');
    for(const box of [e.portrait,e.landscape]) if(!box||!valid(box.x,-100,100)||!valid(box.y,-100,100)||!valid(box.width,3,150)||!valid(box.overlap,0,85)||!valid(box.rotation??0,-180,180))throw Error('Ogiltig placering.');
  }
}
export async function readGraphic(file) {
  if(file.type==='image/png')return readPicture(file);
  if(!/\.svg$/i.test(file.name)&&file.type!=='image/svg+xml')throw Error('Välj en PNG- eller SVG-fil.');
  if(file.size>5e6)throw Error('Välj en SVG under 5 MB.');
  // Decode as an isolated image. Only the resulting pixels enter the document.
  const url=URL.createObjectURL(new Blob([file],{type:'image/svg+xml'}));
  try {
    const img=await loadImage(url),scale=2400/Math.max(img.naturalWidth,img.naturalHeight);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    return {name:file.name,width:canvas.width,height:canvas.height,data:canvas.toDataURL('image/png')};
  } finally {URL.revokeObjectURL(url);}
}
export async function christmas(example) {
  const campaign=blankCampaign(), files=new Map();
  campaign.name='Julklappstips – '+(example==='middle'?'mittband':'hörnband');
  async function add(filename,name,role,portrait,landscape) {
    const response=await fetch(new URL('../../assets/'+filename+'.png',import.meta.url));
    if(!response.ok)throw Error('Exempelbilden kunde inte hämtas.');
    const asset=await readGraphic(new File([await response.blob()],filename+'.png',{type:'image/png'}));
    const e=element(crypto.randomUUID(),name);
    Object.assign(e,{role,portrait:{...e.portrait,...portrait},landscape:{...e.landscape,...landscape}});
    files.set(e.assetId,asset);campaign.elements.push(e);
  }
  await add('gift-parcels','Tomte och paket','decor',{x:65,y:77,width:36},{x:78,y:69,width:23});
  if(example==='middle')await add('gift-middle-band','Band med rosett','band',{x:0,y:34,width:100,overlap:48},{x:0,y:16,width:100,overlap:50});
  else {
    await add('gift-ribbon','Rosett','decor',{x:0,y:0,width:35},{x:0,y:0,width:22});
    await add('gift-tips-banner','Julklappstips','decor',{x:48,y:0,width:52},{x:64,y:0,width:36});
  }
  return {campaign,files};
}
export function graphicBounds(e,asset,format,width,height) {
  const b=e[orientation(format)],w=width*b.width/100;
  return {x:width*b.x/100,y:height*b.y/100,w,h:w*asset.height/asset.width,rotation:b.rotation??0};
}
const path=pathModule.default;
export function itemBounds(items) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  function include(x,y){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  for(const item of items) {
    if(item.kind==='image'){const b=rotatedBounds(item);include(b.x,b.y);include(b.x+b.w,b.y+b.h);continue;}
    path(item.d).abs().unshort().unarc().iterate((s,i,x,y)=>{
      if(s[0]==='H')include(s[1],y);
      else if(s[0]==='V')include(x,s[1]);
      else for(let j=1;j+1<s.length;j+=2)include(s[j],s[j+1]);
    });
  }
  return Number.isFinite(left)?{left,right,top,bottom}:null;
}
function fitGroup(items,hits,area) {
  const bounds=itemBounds(items);
  if(!bounds)return {items:[],hits:[]};
  const {left,right,top,bottom}=bounds;
  const anchored=hits.filter(hit=>hit.frameAlign);
  const scale=Math.min(area.w/Math.max(1,right-left),area.h/Math.max(1,bottom-top),anchored.length?1:1.25);
  const x=area.x+(area.w-(right-left)*scale)/2-left*scale,y=area.y+(area.h-(bottom-top)*scale)/2-top*scale;
  // A ribbon changes the height available to each group. Keep explicitly
  // aligned frames attached to their horizontal guide as the group shrinks.
  const offsets=new Map();
  for(const hit of anchored){
    const fraction=hit.frameAlign==='left'?0:hit.frameAlign==='right'?1:.5;
    offsets.set(hit.id,(hit.x+hit.w*fraction)*(1-scale));
  }
  const transform=(d,id)=>path(d).scale(scale).translate(offsets.get(id)??x,y).toString();
  const box=b=>({...b,x:b.x*scale+(offsets.get(b.id)??x),y:b.y*scale+y,w:b.w*scale,h:b.h*scale});
  return {items:items.map(i=>i.kind==='image'?{...box(i),photo:box(i.photo),clip:transform(i.clip)}:{...i,d:transform(i.d,i.textBlockId)}),hits:hits.map(box)};
}
export function applyCampaign(scene,doc,files,split,contentStart=1) {
  const {width,height}=scene, decorations=[],graphics=[];
  let band;
  for(const e of doc.campaign.elements) {
    const asset=files.get(e.assetId);
    if(!asset)return {...scene,error:'Mallens grafik saknas.'};
    const b=graphicBounds(e,asset,doc.format,width,height);
    const item={kind:'image',...b,photo:b,source:asset.data,naturalWidth:asset.width,clip:`M${b.x} ${b.y}h${b.w}v${b.h}h${-b.w}Z`};
    graphics.push({id:e.id,...b});
    if(e.role==='band')band={item,overlap:e[orientation(doc.format)].overlap};
    else decorations.push(item);
  }
  const backdrop=[scene.items[0],...decorations,...scene.items.slice(1,contentStart)];
  const content=scene.items.slice(contentStart);
  if(!band)return {...scene,graphics,items:[...backdrop,...content]};
  const bounds=rotatedBounds(band.item);
  const pad=width*.025,upperHeight=bounds.y-pad;
  const lowerY=bounds.y+bounds.h*(1-band.overlap/100)+pad;
  if(upperHeight<32||height-lowerY<36)return {...scene,graphics,items:[...backdrop,...content,band.item],error:'Flytta bandet eller minska dess bredd så att innehållet får plats.'};
  const upper=fitGroup(scene.items.slice(contentStart,split),scene.hits.filter(h=>h.kind==='image'||h.id===doc.blocks[0]?.id),{x:pad,y:pad,w:width-2*pad,h:Math.max(1,upperHeight-pad)});
  const lower=fitGroup(scene.items.slice(split),scene.hits.filter(h=>h.kind!=='image'&&h.id!==doc.blocks[0]?.id),{x:pad,y:lowerY,w:width-2*pad,h:height-lowerY-pad});
  return {...scene,graphics,items:[...backdrop,...upper.items,...lower.items,band.item],hits:[...upper.hits,...lower.hits]};
}
