import {React} from '../vendor/engine.js';
const h=React.createElement;

export function RotationControl({value=0,onChange}) {
  return h('div',{className:'field'},
    h('label',null,h('span',{className:'label'},'Rotation · '+value+'°'),
      h('input',{type:'range','aria-label':'Rotation',min:-180,max:180,step:1,value,
        onChange:event=>onChange(Number(event.target.value))})),
    h('div',{className:'placement-buttons'},[-45,0,45].map(angle=>
      h('button',{key:angle,type:'button',className:'button','aria-pressed':angle===value,onClick:()=>onChange(angle)},
        (angle>0?'+':'')+angle+'°'))));
}
