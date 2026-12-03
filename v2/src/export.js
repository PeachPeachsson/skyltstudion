import {rotatedBounds} from './rotation.js';
import {PDFDocument,rgb,grayscale} from '../vendor/pdf.js';
import {formats,sheetPlan} from './model.js';
import {cutMarks,sheetSVG} from './scene.js?v=pattern';
import {loadImage} from './storage.js';
const color=hex=>hex==='#000000'?grayscale(0):rgb(...[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
// Only the photograph is rasterized. Text, logos and decoration remain vectors.
// Clip the frame and sign edges into the same transparent image before embedding.
export async function maskedPhoto(item,scene) {
  const bounds=rotatedBounds(item);
  const x=Math.max(0,bounds.x),y=Math.max(0,bounds.y);
  const w=Math.min(scene.width,bounds.x+bounds.w)-x,h=Math.min(scene.height,bounds.y+bounds.h)-y;
  if(w<=0||h<=0)return null;
  const img=await loadImage(item.source),scale=Math.min(img.naturalWidth/item.photo.w,6000/Math.max(w,h));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(w*scale));canvas.height=Math.max(1,Math.ceil(h*scale));
  const ctx=canvas.getContext('2d');ctx.scale(canvas.width/w,canvas.height/h);ctx.translate(-x,-y);
  if(item.rotation) {
    const cx=item.x+item.w/2,cy=item.y+item.h/2;
    ctx.translate(cx,cy);ctx.rotate(item.rotation*Math.PI/180);ctx.translate(-cx,-cy);
  }
  ctx.clip(new Path2D(item.clip));
  const p=item.photo;ctx.drawImage(img,p.x,p.y,p.w,p.h);
  return {x,y,w,h,data:canvas.toDataURL('image/png')};
}
export async function makePDF(scene,doc,placement='single',cuts=true) {
  if(scene.error)throw Error(scene.error);
  const plan=sheetPlan(doc.format,placement),f=formats[doc.format],pt=72/25.4,s=(f.w-2*f.margin)/scene.width;
  const pdf=await PDFDocument.create(),page=pdf.addPage([plan.w*pt,plan.h*pt]);
  pdf.setTitle(doc.name);pdf.setCreator('Jordnära Skyltstudion 2.0');
  const images=new Map();
  for(const item of scene.items)if(item.kind==='image'){const photo=await maskedPhoto(item,scene);if(photo)images.set(item,{...photo,embedded:await pdf.embedPng(photo.data)});}
  for(const copy of plan.copies) for(const item of scene.items) {
    const x=copy.x+f.margin,y=copy.y+f.margin;
    if(item.kind==='image') {
      const p=images.get(item);if(p)page.drawImage(p.embedded,{x:(x+p.x*s)*pt,y:(plan.h-y-(p.y+p.h)*s)*pt,width:p.w*s*pt,height:p.h*s*pt});
    } else page.drawSvgPath(item.d,{x:x*pt,y:(plan.h-y)*pt,scale:s*pt,color:color(item.fill),opacity:item.opacity});
  }
  if(cuts)for(const item of cutMarks(doc,plan))page.drawSvgPath(item.d,{x:0,y:plan.h*pt,scale:pt,color:color(item.fill)});
  return pdf.save();
}
export async function printSheet(scene,doc,placement,cuts) {
  if(scene.error)throw Error(scene.error);
  const plan=sheetPlan(doc.format,placement),frame=document.createElement('iframe');
  frame.title='Utskriftsoriginal';frame.style.cssText='position:fixed;left:-10000px;top:0;width:800px;height:1000px;border:0';
  document.body.append(frame);
  const target=frame.contentDocument;
  target.open();target.write(`<!doctype html><html><head><title>Jordnära skylt</title><style>@page{size:${plan.w}mm ${plan.h}mm;margin:0}html,body{margin:0;padding:0}svg{display:block;width:${plan.w}mm;height:${plan.h}mm}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}</style></head><body>${sheetSVG(scene,doc,placement,cuts)}</body></html>`);target.close();
  try {
    await Promise.all([...target.querySelectorAll('image')].map(el=>loadImage(el.getAttribute('href'))));
    await new Promise(resolve=>frame.contentWindow.requestAnimationFrame(()=>frame.contentWindow.requestAnimationFrame(resolve)));
    const clean=()=>setTimeout(()=>frame.remove(),1000);frame.contentWindow.addEventListener('afterprint',clean,{once:true});
    frame.contentWindow.focus();frame.contentWindow.print();setTimeout(()=>frame.remove(),120000);
  } catch(e){frame.remove();throw e;}
}
