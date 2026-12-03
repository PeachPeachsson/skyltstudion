import {landscapeAdHeading} from '../grafik/annonsvara-a5.js';
import {renderSign} from '../../assets/studio-updates.js?v=a5ad';
import {rotationTransform,rotatedBounds} from './rotation.js';
import {applyCampaign,itemBounds} from './campaign.js';
import {pathModule,art,extraArt,renderPrice,validatePrice,parsePrice} from '../vendor/engine.js';
import {measureBlock,outlineData} from '../../assets/message-layout.js';
import {primaryPattern} from '../grafik/primary-pattern.js';
import {clippedPath,winterScene} from '../../assets/winter-backgrounds.js?v=pattern';
import {formats,sheetPlan,textAlignment} from './model.js';
const path=pathModule.default, assets={...art,...extraArt};
export const rect=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}Z`;
export const escapeXML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function graphic(name,x,y,w,fill,angle=0) {
  const a=assets[name]; if(!a) return [];
  const [vx,vy,vw,vh]=a.viewBox.split(/\s+/).map(Number),scale=w/vw;
  const ds=[...a.paths,...(a.circles||[]).map(c=>`M${c.cx-c.r} ${c.cy}a${c.r} ${c.r} 0 1 0 ${c.r*2} 0a${c.r} ${c.r} 0 1 0 ${-c.r*2} 0`)];
  return ds.map(d=>({d:path(d).translate(-vx,-vy).rotate(angle,vw/2,vh/2).scale(scale).translate(x,y).toString(),fill}));
}
const patternCache=new Map();
function primaryPatternShapes(width,height) {
  const key=width+'x'+height;
  if(!patternCache.has(key)){
    const scale=Math.max(width/primaryPattern.width,height/primaryPattern.height);
    const x=(width-primaryPattern.width*scale)/2,y=(height-primaryPattern.height*scale)/2;
    const contours=[];
    for(const source of primaryPattern.paths){
      const d=path(source).scale(scale).translate(x,y).round(3).toString();
      const bounds=itemBounds([{d}]);
      if(bounds.right<=0||bounds.bottom<=0||bounds.left>=width||bounds.top>=height)continue;
      const inside=bounds.left>=0&&bounds.top>=0&&bounds.right<=width&&bounds.bottom<=height;
      contours.push(inside?d:clippedPath(d,width,height,path));
    }
    patternCache.set(key,[{d:contours.join(' '),fill:primaryPattern.fill,opacity:.05}]);
  }
  return patternCache.get(key);
}
export function themeShapes(theme,background,width,height,priceLayout=false) {
  if(theme==='primary-pattern')return primaryPatternShapes(width,height);
  if(['snowfall','winter-frame'].includes(theme)) return winterScene({width,height,shapes:[{}]},{decorationStyle:theme,background},path).shapes.slice(1);
  const small=Math.min(width,height), pale=background==='white'?'#e2e6ec':'#5c7897';
  if(theme==='flowers'&&priceLayout){
    const flowers=width>height?
      [[1,25,20,140],[2,790,height*.52,175],[1,35,height-185,155]]:
      [[1,68,height*.042,165,-55],[1,830,height*.052,120],[2,90,height*.385,185],
        [1,568,height*.28,390],[1,70,height*.755,218,-55],[2,735,height*.79,210]];
    return flowers.flatMap(([flower,x,y,w,angle])=>graphic('flower'+flower,x,y,w,pale,angle));
  }
  if(theme==='flowers') return [[.04,.03,.18],[.77,.23,.32],[.02,.67,.25],[.8,.84,.2]].flatMap(([x,y,s],i)=>graphic(i%2?'flower2':'flower1',x*width,y*height,s*small,pale));
  return [];
}
export function frameBounds(image,width,height) {
  const side=Math.min(width,height)*image.size/100;
  const ratio=image.shape==='original'?(image.ratio||1):image.shape==='rounded'?1/.78:1;
  return {x:width*image.x/100,y:height*image.y/100,w:side*Math.min(1,ratio),h:side*Math.min(1,1/ratio)};
}
export function framePath(shape,x,y,w,h) {
  if(shape==='square'||shape==='original') return rect(x,y,w,h);
  if(shape==='circle') return `M${x+w/2} ${y}a${w/2} ${h/2} 0 1 0 0 ${h}a${w/2} ${h/2} 0 1 0 0 ${-h}Z`;
  if(shape==='organic') return `M${x+w*.5} ${y}C${x+w*.8} ${y-h*.03} ${x+w*1.04} ${y+h*.3} ${x+w*.97} ${y+h*.58}C${x+w*.9} ${y+h*.95} ${x+w*.5} ${y+h*1.04} ${x+w*.18} ${y+h*.9}C${x-w*.12} ${y+h*.77} ${x-w*.02} ${y+h*.29} ${x+w*.14} ${y+h*.13}Q${x+w*.29} ${y} ${x+w*.5} ${y}Z`;
  const r=w*.08;
  return `M${x+r} ${y}H${x+w-r}Q${x+w} ${y} ${x+w} ${y+r}V${y+h-r}Q${x+w} ${y+h} ${x+w-r} ${y+h}H${x+r}Q${x} ${y+h} ${x} ${y+h-r}V${y+r}Q${x} ${y} ${x+r} ${y}Z`;
}
export function imageGeometry(image,asset,width,height) {
  const b=frameBounds(image,width,height);
  const scale=Math.max(b.w/asset.width,b.h/asset.height)*image.zoom;
  const w=asset.width*scale,h=asset.height*scale;
  return {kind:'image',id:image.id,...b,rotation:image.rotation??0,shape:image.shape,clip:framePath(image.shape,b.x,b.y,b.w,b.h),source:asset.data,
    photo:{x:b.x-(w-b.w)*image.focusX/100,y:b.y-(h-b.h)*image.focusY/100,w,h},naturalWidth:asset.width};
}
function addPriceSplash(scene,splash,font,background) {
  const sign={...splash.price,mode:'standard',background,decoration:splash.splashStyle!=='none',decorationStyle:splash.splashStyle,footer:''};
  const priceScene=renderPrice(font,sign);
  // Omit the paper and logo so the badge can be placed over other layers.
  const logo=assets[background==='white'?'logoDark':'logo'];
  const offer=priceScene.shapes.slice(1+logo.paths.length+(logo.circles?.length??0));
  const {left,right,top,bottom}=itemBounds(offer.slice(0,assets.splash.paths.length));
  const scale=Math.min(scene.width,scene.height)*splash.size/100/Math.max(right-left,bottom-top);
  const w=(right-left)*scale,h=(bottom-top)*scale;
  const x=Math.max(0,Math.min(scene.width-w,scene.width*splash.x/100-w/2));
  const y=Math.max(0,Math.min(scene.height-h,scene.height*splash.y/100-h/2));
  for(const shape of offer){
    scene.items.push({...shape,d:path(shape.d).translate(-left,-top).scale(scale).translate(x,y).toString()});
  }
  scene.hits.push({kind:'splash',id:splash.id,x,y,w,h});
  // Annonsvara uses the same product and offer validation without requiring a headline.
  scene.error ||= validatePrice({...sign,mode:'ad'})||priceScene.error||'';
}
function addRecommendedPrice(scene,font,sign) {
  const amount=sign.recommended.trim();
  if(!parsePrice(amount)){
    scene.error ||= amount?'Kontrollera rekommenderat pris.':'Ange leverantörens rekommenderade pris.';
    return;
  }
  const landscape=scene.width>scene.height;
  const text='Rek. pris '+amount+' '+sign.recommendedUnit;
  const centerX=landscape?720:scene.width/2;
  const centerY=landscape?scene.height-35:scene.height*.944;
  const maxWidth=landscape?500:820;
  const maxHeight=landscape?24:scene.height*.028;
  let size=landscape?23:31;
  let block=measureBlock(font,text,size,maxWidth,1,'one');
  while(size>2&&(block.measuredWidth>maxWidth||block.height>maxHeight)){
    size-=.5;
    block=measureBlock(font,text,size,maxWidth,1,'one');
  }
  const outline=block.outlines[0],box=outline.getBoundingBox();
  scene.items.push({d:path(outlineData(outline)).translate(centerX-(box.x1+box.x2)/2,centerY-(box.y1+box.y2)/2).toString(),
    fill:sign.background==='white'?'#000000':'#ffffff'});
}
// Find a continuous free interval between the padded edges of the photos.
function widestGap(start,end,spans) {
  let cursor=start,best={start,size:0};
  for(const [a,b] of spans.sort((one,two)=>one[0]-two[0])) {
    if(b<=cursor||a>=end)continue;
    if(a-cursor>best.size)best={start:cursor,size:a-cursor};
    cursor=Math.max(cursor,b);
  }
  return end-cursor>best.size?{start:cursor,size:end-cursor}:best;
}
export function compose(doc,font,files,{offerEditor=false,overlay=false,templateEditor=false}={}) {
  if(offerEditor||(doc.type==='price'&&doc.campaignOffer)){
    const base=compose({...doc,type:'price',theme:'none',campaignOffer:false},font,files);
    const layers=compose({...doc,type:'message',campaign:null,theme:'none',footer:''},font,files,{overlay:true});
    const behind=new Set(doc.images.filter(layer=>layer.behindText).map(layer=>layer.id));
    const back=layers.items.filter(item=>behind.has(item.id));
    const front=layers.items.slice(1).filter(item=>!behind.has(item.id));
    // Keep template photos over background motifs and below the live offer.
    const firstContent=base.items.findIndex((item,i)=>i>0&&item.kind!=='image');
    const split=firstContent<0?1:firstContent;
    const background=doc.campaign?[]:themeShapes(doc.theme,doc.background,base.width,base.height);
    return {...layers,items:[base.items[0],...background,...base.items.slice(1,split),...back,...base.items.slice(split),...front],
      error:base.error||layers.error,warnings:[...base.warnings,...layers.warnings]};
  }
  const format=formats[doc.format],width=1000,height=1000*(format.h-2*format.margin)/(format.w-2*format.margin);
  const white=doc.background==='white', fg=white?'#000000':'#ffffff';
  const campaign = doc.campaign?.elements?.length > 0;
  if(doc.type==='price') {
    const sign={...doc.price,background:doc.background,decoration:doc.splashStyle!=='none',decorationStyle:doc.splashStyle,anchorSplashDecoration:true,footer:doc.footer};
    const renderOffer=price=>doc.format==='a5-landscape'&&price.mode==='ad'
      ? renderSign(font,price,height/width,format.w-2*format.margin,{...assets,landscapeAdHeading},path,parsePrice)
      : renderPrice(font,price,height/width,format.w-2*format.margin);
    const scene=renderOffer(sign);
    const result = {...scene,items:scene.shapes,hits:[],error:validatePrice(sign)||scene.error||'',warnings:scene.smallText?['Texten har minskats för att få plats.']:[]};
    if(sign.showRecommended)addRecommendedPrice(result,font,sign);
    if(!campaign){
      const backdrop=themeShapes(doc.theme,doc.background,width,height,true);
      result.items.splice(1,0,...backdrop);
      return result;
    }
    let split=1;
    if(doc.campaign.elements.some(e=>e.role==='band')) {
      // Identify the price splash with the renderer itself, including Annonsvara.
      const probe=renderOffer({...sign,color:'#010203'});
      split=probe.shapes.findIndex(i=>i.fill==='#010203');
      if(split<1)split=1;
    }
    return applyCampaign(result,doc,files,split);
  }
  const items=[{d:rect(0,0,width,height),fill:white?'#ffffff':'#3d5980'},...(campaign?[]:themeShapes(doc.theme,doc.background,width,height))];
  const themeEnd=items.length;
  const warnings=[],hits=[];
  const wrapped=[],backgroundPhotos=[];
  for(const layer of doc.images) {
    const asset=files.get(layer.assetId);
    if(!asset) continue;
    const item=imageGeometry(layer,asset,width,height);
    const hit={id:layer.id,kind:'image',rotation:item.rotation,...frameBounds(layer,width,height)};
    if(layer.behindText) backgroundPhotos.push({item,hit});
    else {
      items.push(item);
      wrapped.push(rotatedBounds(item));
      hits.push(hit);
    }
    const dpi=item.naturalWidth/(item.photo.w/width*(format.w-2*format.margin)/25.4);
    if(dpi<120) warnings.push(`Bilden kan bli oskarp i detta format (${Math.round(dpi)} dpi).`);
  }
  items.splice(themeEnd,0,...backgroundPhotos.map(p=>p.item));
  const contentStart=themeEnd+backgroundPhotos.length;
  const landscape=height<width, logoW=landscape?260:350, logoY=landscape?28:height*.045;
  const emptyTemplate=templateEditor&&!doc.blocks.length&&!doc.images.length&&!doc.splashes.length&&!doc.footer&&
    doc.layout.icon==='none'&&doc.theme==='none'&&!campaign;
  if(!overlay&&!emptyTemplate)items.push(...graphic(white?'logoDark':'logo',(width-logoW)/2,logoY,logoW,white?'#3d5980':'#d6f2f5'));
  let top=logoY+logoW*.29+(landscape?32:65),bottom=height-(doc.footer?95:65),left=70,columnWidth=860;
  if(wrapped.some(image=>image.y<logoY+logoW*.29&&image.y+image.h>logoY&&image.x<(width+logoW)/2&&image.x+image.w>(width-logoW)/2))warnings.push('Bilden ligger bakom logotypen. Flytta den lite nedåt.');
  const hasIcon=doc.layout.icon!=='none',iconSize=landscape?120:170;
  const iconSpace=hasIcon?iconSize+36:0;
  const fontMap={headline:font,subtitle:font.messageFonts.subtitle,body:font.messageFonts.body};
  const maxSizes=landscape?{headline:83,subtitle:44,body:36}:{headline:105,subtitle:53,body:40};
  function layout(scale) {
    return doc.blocks.map((b,index)=>{
      const w=columnWidth*b.width/100,size=maxSizes[b.role]*b.size/100*scale;
      const m=measureBlock(fontMap[b.role],b.text,size,w,b.leading,'auto');
      return {...m,block:b,gap:index?b.gap*scale:0};
    });
  }
  const total=bs=>bs.reduce((s,b)=>s+b.height+b.gap,iconSpace);
  let scale=1,blocks=layout(scale);
  let sideAlign=null;
  const naturalHeight=total(blocks);
  const naturalTop=top+Math.max(0,bottom-top-naturalHeight)*doc.layout.position/100;
  const right=left+columnWidth;
  const obstacles=wrapped.filter(b=>b.x+b.w>0&&b.x<width&&b.y+b.h>0&&b.y<height)
    .map(b=>({left:b.x-35,right:b.x+b.w+35,top:b.y-32,bottom:b.y+b.h+32}))
    .filter(b=>b.left<right&&b.right>left&&b.top<bottom&&b.bottom>top);
  const nearby=obstacles.filter(b=>b.top<naturalTop+naturalHeight&&b.bottom>naturalTop);
  if(nearby.length) {
    const gap=widestGap(left,right,nearby.map(b=>[b.left,b.right]));
    const middle=gap.start+gap.size/2;
    // Keep a readable column beside a side photo. A central photo can instead
    // use the full row, leaving the original text alignment above or below it.
    const beside=gap.size>=columnWidth*.4&&nearby.some(b=>Math.abs((b.left+b.right)/2-width/2)>width*.1);
    if(beside) {
      left=gap.start;
      columnWidth=gap.size;
      sideAlign=middle>width/2?'right':'left';
    }
    const crossing=obstacles.filter(b=>b.left<left+columnWidth&&b.right>left);
    if(crossing.length) {
      const row=widestGap(top,bottom,crossing.map(b=>[b.top,b.bottom]));
      top=row.start;
      bottom=top+row.size;
    }
    if(beside)blocks=layout(scale);
  }
  const available=bottom-top;
  while(scale>.14&&(total(blocks)>available||blocks.some(b=>b.measuredWidth>b.width))) {scale-=.01;blocks=layout(scale);}
  const error=total(blocks)>available||blocks.some(b=>b.measuredWidth>b.width)?'Texten ryms inte. Korta texten eller minska textstorleken.':!templateEditor&&!overlay&&!doc.splashes.length&&!doc.blocks.some(b=>b.text.trim())?'Lägg till text på skylten.':'';
  if(scale<.99) warnings.push('Texten har anpassats för att få plats. Dina relativa storleksval är kvar.');
  const textTravel=Math.max(0,available-total(blocks));
  let y=top+textTravel*doc.layout.position/100;
  if(hasIcon) {
    const angle={'arrow-up':0,'arrow-right':90,'arrow-down':180,'arrow-left':270}[doc.layout.icon]||0;
    const name=doc.layout.icon==='warning'?'warning':'arrow';
    items.push(...graphic(name,left+(columnWidth-iconSize)/2,y,iconSize,white?'#d2232a':'#ffb445',angle));y+=iconSpace;
  }
  const typography=[];
  let split=items.length;
  for(const b of blocks) {
    y+=b.gap;
    const mode=textAlignment(b.block);
    const align=mode==='auto'?(sideAlign||'center'):mode;
    const frameAlign=doc.format==='a5-landscape'?b.block.frameAlign:undefined;
    const placement=frameAlign||sideAlign||'center';
    const inset=placement==='left'?0:placement==='right'?columnWidth-b.width:(columnWidth-b.width)/2;
    const x=left+inset;
    const color={default:fg,red:'#d2232a',yellow:white?'#000000':'#ffb445',lightblue:white?'#000000':'#d6f2f5'}[b.block.color];
    hits.push({id:b.block.id,x,y:y-8,w:b.width,h:Math.max(b.height+16,40),frameAlign});
    for(let i=0;i<b.outlines.length;i++) {
      const outline=b.outlines[i]; if(!outline)continue;
      const box=outline.getBoundingBox();
      const tx=align==='left'?x-box.x1:align==='right'?x+b.width-box.x2:x+(b.width-box.x1-box.x2)/2;
      items.push({d:path(outlineData(outline)).translate(tx,y+b.ascent+i*b.lineHeight).toString(),fill:color,...(frameAlign?{textBlockId:b.block.id}:{})});
    }
    if(b===blocks[0])split=items.length;
    typography.push({id:b.block.id,size:b.size,x,y,width:b.width,height:b.height,placement}); y+=b.height;
  }
  if(hits.some(b=>b.kind!=='image'&&wrapped.some(image=>b.x<image.x+image.w&&b.x+b.w>image.x&&b.y<image.y+image.h&&b.y+b.h>image.y)))
    warnings.push('Bilden och texten överlappar. Flytta bilden eller välj en snabbplacering.');
  if(doc.footer.trim()) {
    let size=24,m=measureBlock(font.messageFonts.body,doc.footer,size,840,1.2,'one');
    while(m.measuredWidth>840&&size>5)m=measureBlock(font.messageFonts.body,doc.footer,--size,840,1.2,'one');
    const outline=m.outlines[0],b=outline.getBoundingBox();
    items.push({d:path(outlineData(outline)).translate((1000-b.x1-b.x2)/2,height-35-b.y2).toString(),fill:fg});
  }
  const result={width,height,items,hits,typography,textTravel,textScale:scale,error,warnings};
  const composed=campaign?applyCampaign(result,doc,files,split,contentStart):result;
  // Free photos keep their sign coordinates even when a campaign band fits the text.
  composed.hits.unshift(...backgroundPhotos.map(p=>p.hit));
  for(const splash of doc.splashes)addPriceSplash(composed,splash,font,doc.background);
  return composed;
}
export function sceneMarkup(scene,prefix='scene') {
  const outer=`${prefix}-outer`;
  return `<defs><clipPath id="${outer}"><path d="${rect(0,0,scene.width,scene.height)}"/></clipPath></defs><g clip-path="url(#${outer})">`+scene.items.map((item,i)=>{
    if(item.kind!=='image')return `<path fill="${item.fill}"${item.opacity===undefined?'':' fill-opacity="'+item.opacity+'"'} d="${item.d}"/>`;
    const id=`${prefix}-image-${i}`,p=item.photo;
    return `<defs><clipPath id="${id}"><path d="${item.clip}"/></clipPath></defs><image ${item.rotation?'transform="'+rotationTransform(item)+'" ':''}href="${escapeXML(item.source)}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" preserveAspectRatio="none" clip-path="url(#${id})"/>`;
  }).join('')+'</g>';
}
export function signSVG(scene,doc,prefix='sign') {
  const f=formats[doc.format],s=(f.w-2*f.margin)/scene.width;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.w} ${f.h}" width="${f.w}mm" height="${f.h}mm"><path fill="#fff" d="${rect(0,0,f.w,f.h)}"/><g transform="translate(${f.margin} ${f.margin}) scale(${s})">${sceneMarkup(scene,prefix)}</g></svg>`;
}
export function cutMarks(doc,plan) {
  if(!plan.cuts)return [];
  const f=formats[doc.format];
  return plan.copies.flatMap(({x,y})=>[[x,y],[x+f.w,y],[x,y+f.h],[x+f.w,y+f.h]].flatMap(([cx,cy])=>[
    {d:rect(Math.max(0,cx-3),Math.max(0,Math.min(plan.h-.15,cy)),Math.min(6,plan.w-Math.max(0,cx-3)),.15),fill:'#777777'},
    {d:rect(Math.max(0,Math.min(plan.w-.15,cx)),Math.max(0,cy-3),.15,Math.min(6,plan.h-Math.max(0,cy-3))),fill:'#777777'}]));
}
export function sheetSVG(scene,doc,placement,cuts=true) {
  const plan=sheetPlan(doc.format,placement),f=formats[doc.format],s=(f.w-2*f.margin)/scene.width;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${plan.w} ${plan.h}" width="${plan.w}mm" height="${plan.h}mm"><path fill="#fff" d="${rect(0,0,plan.w,plan.h)}"/>`+plan.copies.map(({x,y},i)=>`<g transform="translate(${x+f.margin} ${y+f.margin}) scale(${s})">${sceneMarkup(scene,'copy'+i)}</g>`).join('')+(cuts?cutMarks(doc,plan).map(p=>`<path d="${p.d}" fill="${p.fill}"/>`).join(''):'')+'</svg>';
}
