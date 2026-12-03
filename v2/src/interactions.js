import {rotatedBounds} from './rotation.js';
import {formats} from './model.js';
import {frameBounds} from './scene.js?v=pattern';

export function isDeleteShortcut(event) {
  return ['Delete','Backspace'].includes(event.key)
    && !event.repeat && !event.isComposing && !event.defaultPrevented
    && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
    && !event.target.isContentEditable && !event.target.closest('input,textarea,select');
}

export function reorderBlocks(blocks,id,beforeId=null) {
  const moving=blocks.find(b=>b.id===id);
  if(!moving||beforeId===id)return blocks;
  const remaining=blocks.filter(b=>b.id!==id);
  const index=beforeId===null?remaining.length:remaining.findIndex(b=>b.id===beforeId);
  if(index<0)return blocks;
  return [...remaining.slice(0,index),moving,...remaining.slice(index)];
}
export function insertionBefore(items,id,pointerY) {
  return items.filter(item=>item.id!==id).find(item=>pointerY<item.y+item.h/2)?.id??null;
}
export function documentSize(format) {
  const f=formats[format];return {width:1000,height:1000*(f.h-2*f.margin)/(f.w-2*f.margin)};
}
export function resizeImageCentered(image,changes,format) {
  const {width,height}=documentSize(format),before=frameBounds(image,width,height);
  const next={...image,...changes},after=frameBounds(next,width,height);
  return {...next,x:image.x+(before.w-after.w)/2/width*100,y:image.y+(before.h-after.h)/2/height*100};
}
export function centerImage(image,format,axis='both') {
  const {width,height}=documentSize(format),bounds=frameBounds(image,width,height);
  return {...image,...(axis!=='vertical'?{x:(width-bounds.w)/2/width*100}:{}),...(axis!=='horizontal'?{y:(height-bounds.h)/2/height*100}:{})};
}

export function placeImage(image,format,position) {
  const centered=centerImage(image,format);
  if(position==='center')return centered;
  const {width,height}=documentSize(format);
  const bounds=rotatedBounds({...frameBounds(centered,width,height),shape:image.shape,rotation:image.rotation});
  const dy=position==='top'?-bounds.y:height-bounds.y-bounds.h;
  const dx=position==='corner'?width-bounds.x-bounds.w:0;
  return {...centered,x:centered.x+100*dx/width,y:centered.y+100*dy/height};
}

// Translate a drag in sign coordinates into a crop offset in the rotated frame.
export function panPhoto(image,item,dx,dy) {
  if(!item)return image;
  const radians=(image.rotation||0)*Math.PI/180, cos=Math.cos(radians), sin=Math.sin(radians);
  const move=(focus,distance,travel)=>travel>0.001?Math.max(0,Math.min(100,focus-100*distance/travel)):focus;
  return {...image,focusX:move(image.focusX,dx*cos+dy*sin,item.photo.w-item.w),
    focusY:move(image.focusY,dy*cos-dx*sin,item.photo.h-item.h)};
}
