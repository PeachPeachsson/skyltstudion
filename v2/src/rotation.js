export function rotationTransform({rotation,x,y,w,h}) {
  return rotation ? `rotate(${rotation} ${x+w/2} ${y+h/2})` : undefined;
}

export function rotatedBounds(box) {
  const {x,y,w,h,rotation}=box;
  if (!rotation || box.shape==='circle') return {x,y,w,h};
  const angle=rotation*Math.PI/180;
  const cos=Math.abs(Math.cos(angle)), sin=Math.abs(Math.sin(angle));
  const width=w*cos+h*sin, height=w*sin+h*cos;
  return {x:x+(w-width)/2,y:y+(h-height)/2,w:width,h:height};
}
