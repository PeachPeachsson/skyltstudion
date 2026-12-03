import {React} from '../vendor/engine.js';
import {maxImageSize} from './model.js';

const h=React.createElement;
const degrees=180/Math.PI;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

function snapRotation(value) {
  const angle=((value+540)%360)-180;
  const nearest=45*Math.round(angle/45);
  return Math.abs(angle-nearest)<=5?nearest:Math.round(angle);
}

export function LayerHandle({field,hit,layer,scene,format,handleDrag,onPreview,onCommit,onCancel}) {
  const rotate=field==='rotation',image=hit.kind==='image';
  const label=rotate?'Rotera bilden':image?'Skala bilden':'Skala prissplashen';
  const min=rotate?-180:image?15:10,max=rotate?180:image?maxImageSize:100;
  const value=layer[field]??0,angle=(hit.rotation??0)/degrees;
  const cx=hit.x+hit.w/2,cy=hit.y+hit.h/2;
  const dx=(hit.w*Math.cos(angle)-hit.h*Math.sin(angle))/2;
  const dy=(hit.w*Math.sin(angle)+hit.h*Math.cos(angle))/2;
  const corner=rotate?-1:1;
  function location(point,length,paperLength) {
    const pct=100*(format.margin+point/length*(paperLength-2*format.margin))/paperLength;
    return 'clamp(14px, '+pct+'%, calc(100% - 14px))';
  }
  function start(e) {
    if(e.button!==0||handleDrag.current)return;
    const overlay=e.currentTarget.parentElement.querySelector('.selection-overlay').getBoundingClientRect();
    const sx=overlay.width/scene.width,sy=overlay.height/scene.height;
    const pivotX=overlay.left+cx*sx,pivotY=overlay.top+cy*sy;
    e.currentTarget.focus({preventScroll:true});
    e.currentTarget.setPointerCapture(e.pointerId);
    handleDrag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,pivotX,pivotY,
      vx:dx*sx,vy:dy*sy,startAngle:Math.atan2(e.clientY-pivotY,e.clientX-pivotX),initial:value};
  }
  function pointerValue(e,d) {
    if(e.clientX===d.x&&e.clientY===d.y)return d.initial;
    if(rotate){
      const current=Math.atan2(e.clientY-d.pivotY,e.clientX-d.pivotX);
      return snapRotation(d.initial+(current-d.startAngle)*degrees);
    }
    const change=((e.clientX-d.x)*d.vx+(e.clientY-d.y)*d.vy)/(d.vx*d.vx+d.vy*d.vy);
    return clamp(Math.round(d.initial*(1+change)),min,max);
  }
  function move(e) {
    const d=handleDrag.current;
    if(d?.pointer===e.pointerId)onPreview(pointerValue(e,d));
  }
  function finish(e,apply) {
    const d=handleDrag.current;
    if(d?.pointer!==e.pointerId)return;
    handleDrag.current=null;
    onCancel();
    if(apply){
      const next=pointerValue(e,d);
      if(next!==d.initial)onCommit(next);
    }
  }
  function keyDown(e) {
    if(e.key==='Escape'&&handleDrag.current){
      handleDrag.current=null;onCancel();e.preventDefault();return;
    }
    const step=e.shiftKey?(rotate?45:10):1;
    const values={Home:min,End:max,ArrowLeft:value-step,ArrowDown:value-step,ArrowRight:value+step,ArrowUp:value+step};
    if(!handleDrag.current&&Object.hasOwn(values,e.key)){
      e.preventDefault();onCommit(clamp(values[e.key],min,max));
    }
  }
  return h('button',{type:'button',role:'slider',className:'layer-handle'+(rotate?' rotate-handle':''),
    title:rotate?'Rotera bilden · fäster var 45:e grad':label,'aria-label':label,'aria-valuemin':min,'aria-valuemax':max,
    'aria-valuenow':value,'aria-valuetext':value+(rotate?'°':' %'),
    style:{left:location(cx+corner*dx,scene.width,format.w),top:location(cy+corner*dy,scene.height,format.h)},
    onPointerDown:start,onPointerMove:move,onPointerUp:e=>finish(e,true),onPointerCancel:e=>finish(e,false),
    onLostPointerCapture:e=>finish(e,false),onKeyDown:keyDown
  },h('svg',{viewBox:'0 0 24 24','aria-hidden':true,style:rotate?undefined:{transform:'rotate('+(hit.rotation??0)+'deg)'}},
    h('path',{d:rotate?'M20 5v6h-6M20 11a8 8 0 1 0-2 7':'M5 5l14 14M5 12V5h7M12 19h7v-7'})));
}
