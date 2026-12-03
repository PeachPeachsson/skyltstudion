import {snowflakes} from './snowflake-paths.js';

export const isWinter = sign => sign.decoration && ['snowfall', 'winter-frame'].includes(sign.decorationStyle);
// Fixed positions keep saved signs, preview and every printed copy identical.
const snowfall = [
  [.09,.055,88,0,0],[.38,.05,34,1,12],[.69,.035,35,1,0],[.82,.05,31,2,5],[.92,.055,34,2,20],
  [.15,.12,35,1,0],[.63,.10,85,0,15],[.27,.16,30,2,0],[.45,.15,63,0,0],
  [.10,.195,82,1,8],[.73,.185,56,1,0],[.89,.175,74,2,18],[.57,.23,49,1,0],
  [.79,.24,31,1,0],[.68,.255,30,2,0],[.055,.28,35,1,0],[.28,.27,50,1,0],
  [.50,.30,62,0,0],[.77,.33,43,2,10],[.91,.35,74,0,14],[.34,.35,27,2,0],
  [.22,.385,46,0,0],[.09,.42,47,1,0],[.54,.425,57,1,8],[.76,.44,53,2,0],
  [.43,.485,61,2,10],[.91,.515,73,0,14],[.61,.525,35,2,0],[.165,.54,46,1,0],
  [.50,.59,85,1,10],[.70,.595,34,1,0],[.28,.645,55,1,0],[.09,.705,35,2,15],
  [.89,.69,36,1,0],[.56,.755,24,1,0],[.34,.855,36,2,0],[.925,.88,35,1,0]
];
const cache = new Map();

// Clip the edge ornaments as vector contours, so they never spill into the
// paper margin or neighbouring signs. Only clipped curves are flattened, to a
// sub-pixel tolerance; ordinary snowflakes retain the original Bézier curves.
export function clippedPath(d, width, height, path) {
  const contours = []; let points = [], current = [0,0], start = current;
  const add = point => {points.push(point); current = point;};
  const mid = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
  const curve = (a,b,c,d,depth=0) => {
    const distance = p => Math.abs((d[1]-a[1])*p[0]-(d[0]-a[0])*p[1]+d[0]*a[1]-d[1]*a[0]) / (Math.hypot(d[0]-a[0],d[1]-a[1]) || 1);
    if (depth >= 12 || Math.max(distance(b),distance(c)) < .08) {add(d);return;}
    const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),center=mid(abc,bcd);
    curve(a,ab,abc,center,depth+1);curve(center,bcd,cd,d,depth+1);
  };
  const finish = () => {if(points.length) contours.push(points);points=[];};
  path(d).abs().unshort().unarc().iterate(s => {
    const end = s.slice(-2);
    switch(s[0]) {
      case 'M': finish();add(end);start=end;break;
      case 'L': add(end);break;
      case 'H': add([s[1],current[1]]);break;
      case 'V': add([current[0],s[1]]);break;
      case 'C': curve(current,s.slice(1,3),s.slice(3,5),end);break;
      case 'Q': {const a=current,b=s.slice(1,3);curve(a,[a[0]+2/3*(b[0]-a[0]),a[1]+2/3*(b[1]-a[1])],[end[0]+2/3*(b[0]-end[0]),end[1]+2/3*(b[1]-end[1])],end);break;}
      case 'Z': finish();current=start;break;
      default: throw Error('Unsupported snowflake path command: '+s[0]);
    }
  });
  finish();
  const clip = (polygon, axis, bound, greater) => {
    const output=[]; if(!polygon.length) return output;
    let a=polygon[polygon.length-1],aInside=greater?a[axis]>=bound:a[axis]<=bound;
    for(const b of polygon) {
      const bInside=greater?b[axis]>=bound:b[axis]<=bound;
      if(aInside!==bInside) {const t=(bound-a[axis])/(b[axis]-a[axis]);const point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];point[axis]=bound;output.push(point);}
      if(bInside) output.push(b);
      a=b;aInside=bInside;
    }
    return output;
  };
  return contours.map(p => {
    for(const [axis,bound,greater] of [[0,0,true],[0,width,false],[1,0,true],[1,height,false]]) p=clip(p,axis,bound,greater);
    return p.length<3?'':'M'+p.map(point=>point.map(value=>Number(value.toFixed(3))).join(' ')).join('L')+'Z';
  }).join('');
}

export function winterScene(scene, sign, path) {
  const {width,height}=scene, style=sign.decorationStyle;
  const key=[style,width,height,sign.background].join(':');
  let ornaments=cache.get(key);
  if(!ornaments) {
    const small=Math.min(width,height);
    const placements=style==='snowfall'?snowfall:[
      [.10,.08,440,0,-12],[.52,-.015,270,2,10],[-.015,.36,195,0,18],
      [1,.91,430,0,12],[.66,1.025,265,2,-10]
    ];
    const fill=sign.background==='white'?'#dce5ef':style==='snowfall'?'#6683a3':'#557396';
    ornaments=placements.map(([x,y,size,index,angle])=>{
      const asset=snowflakes[index], scale=size/1000*small/asset.width;
      const d=path(asset.d).translate(-asset.width/2,-asset.height/2).scale(scale).rotate(angle).translate(x*width,y*height).round(4).toString();
      return {d:style==='winter-frame'?clippedPath(d,width,height,path):d,fill};
    });
    if(cache.size>=24) cache.clear();
    cache.set(key,ornaments);
  }
  return {...scene,shapes:[scene.shapes[0],...ornaments,...scene.shapes.slice(1)]};
}
