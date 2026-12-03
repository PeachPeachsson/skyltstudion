import {reorderBlocks,insertionBefore,resizeImageCentered,centerImage,documentSize} from '../src/interactions.js';
import {parseFont,normalize} from '../vendor/engine.js';
import {PDFDocument} from '../vendor/pdf.js';
import {loadFonts,outlineData} from '../../assets/message-layout.js';
import {newDocument,newSplash,block,switchFormat,normalizeDocument,formats,sheetPlan} from '../src/model.js';
import {compose,signSVG,sheetSVG,imageGeometry,frameBounds} from '../src/scene.js?v=pattern';
import {itemBounds} from '../src/campaign.js';
import {offerDesign,applyLayout,atFormat,changeCampaignType,applyDecoration,removeCampaign,hasCampaign,messageDesign} from '../src/campaign-layout.js';
import {makePDF,maskedPhoto,printSheet} from '../src/export.js';
import {loadImage,packedDocument,verifyAssets} from '../src/storage.js';
const out=document.querySelector('#result');
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const near=(a,b)=>Math.abs(a-b)<.001;
document.querySelector('#run').onclick=async()=>{
  out.textContent='Kontrollerar…';let checks=0;
  const pass=message=>{checks++;out.textContent+=`\n✓ ${message}`;};
  try {
    const font=await loadFonts(parseFont);
    for(const f of [font,font.messageFonts.subtitle,font.messageFonts.body]){const original=f.getPath.bind(f);f.getPath=(...args)=>{const p=original(...args);p.toPathData=()=>outlineData(p);return p;};}
    for(const type of ['price','message'])for(const format of Object.keys(formats)) {
      const doc=newDocument(type);doc.format=format;const f=formats[format];
      const scene=compose(doc,font,new Map());assert(!scene.error,scene.error);assert(!signSVG(scene,doc).includes('NaN'),`${type}/${format}: NaN`);
      const pdf=await PDFDocument.load(await makePDF(scene,doc));
      assert(pdf.getPageCount()===1,'Sidantal');const size=pdf.getPage(0).getSize();assert(near(size.width,f.w*72/25.4)&&near(size.height,f.h*72/25.4),'Pappersmått');
      pass(`${type}/${format}: layout och en PDF-sida i rätt storlek`);
    }
    for(const [format,placement,count] of [['a5','center',1],['a5','two',2],['a6','four',4]]) {
      const doc=newDocument('message');doc.format=format;const scene=compose(doc,font,new Map()),plan=sheetPlan(format,placement),svg=sheetSVG(scene,doc,placement);
      assert(plan.copies.length===count,'Antal original');assert((svg.match(/id="copy\d-outer"/g)||[]).length===count,'Antal i SVG');
      const pdf=await PDFDocument.load(await makePDF(scene,doc,placement));assert(near(pdf.getPage(0).getWidth(),plan.w*72/25.4),'PDF arkbredd');
      pass(`${placement}: ${count} original, rätt ark och skärmärken`);
    }
    let d=newDocument('message');d.blocks[0].size=85;d.layout.position=66;d.blocks[1].gap=60;const original=JSON.stringify(d.blocks);
    d=switchFormat(d,'50x70');assert(d.blocks[0].size===85,'Relativ storlek');d.layout.position=30;d=switchFormat(d,'a4');assert(d.layout.position===66&&JSON.stringify(d.blocks)===original,'Återställd A4');
    d=normalizeDocument(JSON.parse(JSON.stringify(d)));d=switchFormat(d,'50x70');assert(d.layout.position===30,'Sparade formatvarianter');pass('Relativ storlek och formatvarianter överlever tur/retur och skyltfil');
    d=newDocument('price');d.price.price='49,90';const s1=signSVG(compose(d,font,new Map()),d);d.price.price='49:90';assert(s1===signSVG(compose(d,font,new Map()),d),'Decimaler');pass('Komma och kolon ger identiska upphöjda ören');
    const comparison=newDocument('price');
    Object.assign(comparison.price,{showOriginal:false,showRecommended:true,recommended:'849,90',recommendedUnit:'kr/kg'});
    const restoredPrice=normalizeDocument(packedDocument(comparison,new Map()).document);
    const drawn=new Set(),recordingFont=Object.create(font);
    recordingFont.getPath=(text,...args)=>{drawn.add(text);return font.getPath(text,...args);};
    for(const format of ['a4','a5-landscape'])for(const mode of ['standard','ad']){
      restoredPrice.format=format;restoredPrice.price.mode=mode;drawn.clear();
      const scene=compose(restoredPrice,recordingFont,new Map());
      assert(!scene.error&&drawn.has('Rek. pris 849,90 kr/kg'),'Rekommenderat pris med rätt belopp och enhet');
      assert(![...drawn].some(text=>text.startsWith('Ord. pris')),'Endast en prisjämförelse');
    }
    restoredPrice.price.recommended='abc';
    assert(compose(restoredPrice,font,new Map()).error.includes('rekommenderat pris'),'Ogiltigt rekommenderat pris');
    pass('Rek. pris följer med vid sparning, formatbyte och byte av erbjudandestil');
    for(const unit of ['%','bundle','pay-for']){d.price.unit=unit;d.price.quantity='3';d.price.payQuantity='2';assert(!compose(d,font,new Map()).error,'Erbjudandet fungerar');}pass('Procent, flerpack och köp/betala');
    for(const mode of ['standard','ad'])for(const background of ['blue','white'])for(const theme of ['flowers','snowfall','winter-frame','none']) {
      d=newDocument('price');d.price.mode=mode;d.background=background;d.theme=theme;
      const scene=compose(d,font,new Map());assert(!scene.error&&!signSVG(scene,d).includes('NaN'),'Tema');
    }pass('Alla befintliga teman på blått/vitt och prisskylt/Annonsvara');
    for(const mode of ['standard','ad']) {
      const doc=newDocument('price');doc.format='a5-landscape';doc.price.mode=mode;
      const plain=compose({...doc,splashStyle:'none'},font,new Map());
      const basePaths=new Set(plain.items.map(item=>item.d));
      const badge=itemBounds([plain.items.find(item=>item.fill===doc.price.color)]);
      for(const splashStyle of ['classic','wow','glitter']) {
        const decorated=compose({...doc,splashStyle},font,new Map());
        const motifs=decorated.items.filter(item=>!basePaths.has(item.d));
        const first=itemBounds(motifs.slice(0,motifs.length/2)),second=itemBounds(motifs.slice(motifs.length/2));
        assert(first.top>=badge.top-5&&second.bottom<=badge.bottom+5,'Pyntet följer splashens höjd');
        assert(first.bottom<second.top&&(splashStyle==='classic'?first.right<second.left:second.right<first.left),'Pynt vid motsatta hörn');
        assert(Math.max(first.right,second.right)<plain.width,'Hela pyntet ryms på A5 liggande');
      }
    }
    pass('Splashpynt följer prissplashens hörn på A5 liggande för både Prisskylt och Annonsvara');
    d=newDocument('message');d.blocks=[block('headline','Julpynt till extra bra pris'),block('subtitle','Välkommen in!'),block('body','Åäö – information till kunderna. '.repeat(12))];
    for(const format of Object.keys(formats)){d.format=format;const scene=compose(d,font,new Map());assert(!scene.error,scene.error);for(let i=1;i<scene.typography.length;i++)assert(scene.typography[i].y>=scene.typography[i-1].y+scene.typography[i-1].height,'Text överlappar');}pass('Tre textroller, långa texter och radavstånd utan överlapp');
    const canvas=document.createElement('canvas');canvas.width=800;canvas.height=500;const c=canvas.getContext('2d');c.fillStyle='#ffb445';c.fillRect(0,0,400,500);c.fillStyle='#d2232a';c.fillRect(400,0,400,500);
    const asset={data:canvas.toDataURL('image/png'),width:800,height:500,name:'Testbild'},files=new Map([['test',asset]]);
    for(const format of ['a4','a5-landscape']) {
      const doc=newDocument('message');doc.format=format;
      doc.blocks=[{...block('body','Sommar'),width:75,color:'red'}];
      const render=()=>compose(doc,font,files);
      const baseline=render(),ink=scene=>itemBounds(scene.items.filter(i=>i.fill==='#d2232a'));
      const image={id:'side',assetId:'test',shape:'square',size:30,x:0,y:45,zoom:1,focusX:50,focusY:50};
      doc.images=[image];
      for(const right of [false,true]) {
        image.x=right?75:0;
        const scene=render(),text=scene.typography[0],bounds=ink(scene);
        assert(!scene.error&&near(text.y,baseline.typography[0].y),'Texten behåller sin höjd bredvid bilden');
        assert(right?near(bounds.left,text.x):near(bounds.right,text.x+text.width),'Bild till höger ger vänsterställd text och bild till vänster ger högerställd text');
        const photo=scene.hits.find(h=>h.id==='side');
        assert(right?text.x+text.width<photo.x:text.x>photo.x+photo.w,'Fri spalt bredvid bilden');
      }
      doc.blocks[0].autoAlign=false;
      const manual=render(),box=manual.typography[0],centered=ink(manual);
      assert(near((centered.left+centered.right)/2,box.x+box.width/2),'Manuell centrering i sidospalten');
      delete doc.blocks[0].autoAlign;
      image.y=-50;
      assert(JSON.stringify(render().typography)===JSON.stringify(baseline.typography),'Återställd text utan bild i vägen');
      image.y=42;image.x=0;image.size=110;
      const wide=render(),photo=wide.hits.find(h=>h.id==='side'),text=wide.typography[0];
      assert(!wide.error&&text.y+text.height<=photo.y,'Text ovanför en bred bild');
    }
    pass('Text bredvid bilder till vänster och höger, manuell justering och bred bild i båda riktningarna');
    {
      const message=newDocument('message'),price=newDocument('price');
      price.price.price='297';
      const offer=atFormat(offerDesign(message),'a5-landscape');
      offer.images.push({id:'sticker',assetId:'test',shape:'square',behindText:true,size:40,x:71,y:9,zoom:1,focusX:50,focusY:50});
      const portraitOffer=atFormat(offer,'a4');
      portraitOffer.images[0].x=16;
      const packed=packedDocument({...message,alternateLayout:portraitOffer},files);
      const assets=await verifyAssets(packed.document,packed.assets);
      assert(assets.has('test'),'Grafik som bara finns i prisvarianten ska sparas');
      const sign=applyLayout(packed,{...price,format:'a5-landscape'});
      assert(sign.images[0].x===71&&atFormat(sign,'a6').images[0].x===16,'Granskad placering i varje riktning');
      assert(sign.price.price==='297'&&sign.type==='price','Butikens befintliga pris och skylttyp');
      const rendered=compose(sign,font,assets);
      assert(!rendered.error&&rendered.items.some(item=>item.id==='sticker'),'Prisvariant med egen grafik');
      const pdf=await PDFDocument.load(await makePDF(rendered,sign));
      assert(pdf.getPageCount()===1,'Prisvariant i PDF');
      const other=changeCampaignType(normalizeDocument(sign),'message');
      assert(!other.images.length&&other.blocks.length===message.blocks.length,'Separat budskapsvariant');
      assert(changeCampaignType(other,'price').images[0].x===71,'Prisvariant kvar efter byte av skylttyp');
      pass('Kampanjmall med separata layouter, formatplaceringar, bilder, pris och PDF');
    }
    {
      const original=newDocument('message'),template=newDocument('message');
      const photo={id:'my-photo',assetId:'mine',shape:'square',behindText:true,size:40,x:15,y:25,zoom:1,focusX:50,focusY:50};
      original.images=[photo];
      original.blocks[0].text='Vår ursprungliga rubrik';
      template.images=[{...photo,id:'flowers',assetId:'test'}];
      const assets=new Map([...files,['mine',asset]]);
      let active=applyLayout({document:template},original);
      const packed=packedDocument(active,assets);
      assert((await verifyAssets(packed.document,packed.assets)).has('mine'),'Ursprungsbild sparas med skylten');
      active=changeCampaignType(normalizeDocument(packed.document),'price');
      active=atFormat(active,'a5-landscape');
      active.price.price='397';
      const ribbon={name:'Jul',elements:[]};
      const next=applyDecoration(ribbon,active);
      assert(next.campaign===ribbon&&!next.alternateLayout&&!next.campaignOffer,'Julmallen ersätter hela layoutmallen');
      assert(next.images.length===1&&next.images[0].id==='my-photo','Den egna bilden återställs och mallbilden tas bort');
      assert(!messageDesign(active).campaignBase,'Grundskylten följer inte med till mallbyggaren');
      const restored=removeCampaign(next);
      assert(!hasCampaign(restored)&&restored.price.price==='397'&&restored.format==='a5-landscape','Borttagen mall med aktuellt pris och format');
      assert(changeCampaignType(restored,'message').blocks[0].text===original.blocks[0].text,'Mallen återkommer inte vid byte av skyltvy');
      const reapplied=applyLayout({document:template},applyDecoration(ribbon,original));
      assert(!removeCampaign(reapplied).campaign,'Äldre mall återkommer inte när en ny tas bort');
      const legacy={...active,campaign:ribbon};delete legacy.campaignBase;
      assert(!hasCampaign(removeCampaign(legacy))&&!applyDecoration(ribbon,legacy).images.length,'Tidigare dubbellagrad skylt');
      pass('Kampanjmallar ersätter varandra och kan tas bort efter sparning, vy- och formatbyte');
    }
    {
      const portrait=newDocument('message'),wide=atFormat(portrait,'a5-landscape');
      wide.blocks[0].text='Bara i liggande';
      wide.images=[{id:'wide-photo',assetId:'test',shape:'square',behindText:true,size:40,x:71,y:9,zoom:1,focusX:50,focusY:50}];
      const offer=offerDesign(portrait),wideOffer=offerDesign(wide);
      wideOffer.images[0].x=41;
      const template={...portrait,otherOrientation:wide,alternateLayout:{...offer,otherOrientation:wideOffer}};
      const record=packedDocument(template,files);
      const reopened=normalizeDocument(record.document);
      assert((await verifyAssets(reopened,record.assets)).has('test'),'Bild som enbart används i liggande sparas');
      const sign=newDocument('price');sign.format='a5-landscape';sign.price.price='397';
      const applied=applyLayout({document:reopened},sign);
      assert(applied.images[0].x===41&&applied.price.price==='397','Anpassat liggande erbjudande med aktuellt pris');
      const large=atFormat(applied,'70x100');
      assert(!large.images.length,'Affisch utgår från stående prisvariant');
      const message=changeCampaignType(large,'message');
      const horizontal=atFormat(message,'a5-landscape');
      assert(horizontal.blocks[0].text==='Bara i liggande'&&horizontal.images[0].x===71,'Liggande budskap har egna lager');
      const vertical=atFormat(horizontal,'a6');
      assert(!vertical.images.length&&vertical.blocks[0].text===portrait.blocks[0].text,'Stående budskap överlever formatbyten');
      normalizeDocument(packedDocument(vertical,files).document);
      pass('Fyra kampanjvyer med egna lager, sparning och byte mellan liggande, stående och affisch');
    }
    for(const shape of ['square','circle','rounded','organic']) {
      d=newDocument('message');d.images=[{id:'first',assetId:'test',shape,size:50,x:25,y:12,zoom:1.4,focusX:65,focusY:30}];const scene=compose(d,font,files);
      const item=scene.items.find(i=>i.kind==='image'),masked=await maskedPhoto(item,scene),img=await loadImage(masked.data);
      const test=document.createElement('canvas');test.width=img.width;test.height=img.height;const ctx=test.getContext('2d');ctx.drawImage(img,0,0);
      assert(ctx.getImageData(0,0,1,1).data[3]===(shape==='square'?255:0),'Maskens hörn följer bildformen');assert(ctx.getImageData(img.width/2,img.height/2,1,1).data[3]===255,'Maskens mitt ska vara fylld');
      const pdf=await PDFDocument.load(await makePDF(scene,d));assert(pdf.getPageCount()===1,'Bild i PDF');
      pass(`${shape}: bildmask, transparens, beskärning och PDF`);
    }
    // An unrotated frame wholly outside the sheet can rotate back into view.
    const ribbon={kind:'image',x:-240,y:100,w:160,h:460,rotation:90,
      clip:'M-240 100h160v460h-160Z',photo:{x:-240,y:100,w:160,h:460},source:asset.data};
    const rotated=await maskedPhoto(ribbon,{width:1000,height:1400});
    assert(rotated&&near(rotated.x,0)&&near(rotated.w,70)&&near(rotated.h,160),'Roterad bild klipps efter rotationen');
    const rotatedPixels=await loadImage(rotated.data),probe=document.createElement('canvas');
    probe.width=rotatedPixels.width;probe.height=rotatedPixels.height;
    const pixels=probe.getContext('2d');pixels.drawImage(rotatedPixels,0,0);
    const pixelAt=f=>pixels.getImageData(Math.floor(probe.width/2),Math.floor(probe.height*f),1,1).data;
    assert(pixelAt(.2)[1]>120&&pixelAt(.8)[1]<70&&pixelAt(.2)[3]===255,'Bildhalvorna har vridits medurs i PDF-underlaget');
    pass('Rotation runt mitten och klippning av grafik utanför skyltkanten');
    d.images[0].x=85;d.images[0].y=90;const cropped=await maskedPhoto(compose(d,font,files).items.find(i=>i.kind==='image'),compose(d,font,files));assert(cropped.w<500&&cropped.h<500,'Klipp mot skyltkanten');pass('Bildram klipps mot skylten även i PDF');
    d=newDocument('message');d.images=[{id:'first',assetId:'test',shape:'circle',size:50,x:25,y:12,zoom:1.4,focusX:65,focusY:30}];
    d=switchFormat(d,'a5-landscape');const landscape=compose(d,font,files);assert(!landscape.warnings.some(w=>w.includes('överlappar')||w.includes('logotypen')),'Omkomponering av bild i liggande format');assert(d.images[0].focusX===65,'Bildfokus bevarat');pass('Porträttbild omplaceras i liggande format utan text- eller logotypöverlapp');
    const free=normalizeDocument({...d,images:[{...d.images[0],behindText:true}]});
    for(const format of ['a4','a5-landscape']) {
      const doc=switchFormat(free,format);
      for(const campaign of [null,{name:'Band',elements:[{id:'banner',assetId:'test',name:'Band',role:'band',
        portrait:{x:0,y:40,width:20,overlap:0},landscape:{x:0,y:40,width:20,overlap:0}}]}]) {
        const base=compose({...doc,campaign,images:[]},font,files);
        for(const y of [0,45,75]) {
          const s=compose({...doc,campaign,images:[{...doc.images[0],y}]},font,files);
          assert(!s.error,s.error);
          const photo=s.items.find(item=>item.id===doc.images[0].id);
          assert(photo?.source===asset.data&&near(photo.y,s.height*y/100),'Bakgrundsbilden behåller sin placering');
          assert(JSON.stringify(s.items.filter(item=>item!==photo))===JSON.stringify(base.items),'Text och mall är oberoende av bilden');
          assert(JSON.stringify(s.hits.slice(1))===JSON.stringify(base.hits),'Textens markeringsytor ligger kvar');
        }
      }
    }
    for(const theme of ['none','flowers','snowfall','winter-frame']) {
      const blank=compose({...free,theme:'none',images:[]},font,files);
      const themed=compose({...free,theme,images:[]},font,files);
      const withPhoto=compose({...free,theme},font,files);
      const themeEnd=1+themed.items.length-blank.items.length;
      assert(withPhoto.items[themeEnd].id===free.images[0].id,'Fotot ska ligga direkt efter pyntet i '+theme);
      assert(JSON.stringify(withPhoto.items.slice(themeEnd+1))===JSON.stringify(blank.items.slice(1)),'Logotyp och text ska ligga framför fotot');
    }
    pass('Bilder ligger framför alla temamönster och bakom logotyp och text');
    pass('Fri bild bakom text i stående och liggande format, även med kampanjband');
    const legacy={...d,image:d.images[0],variants:{a4:{layout:d.layout,blocks:{},image:d.images[0]}}};
    delete legacy.images;
    const migrated=normalizeDocument(legacy);
    assert(migrated.images[0].id===migrated.variants.a4.images[0].id,'Bildens formatvarianter kopplas vid migrering');
    const multi={...migrated,images:[...migrated.images,{...migrated.images[0],id:'second',assetId:'other',behindText:true,y:66}]};
    const packed=packedDocument(multi,new Map([...files,['other',asset]]));
    const restored=normalizeDocument(packed.document),restoredFiles=await verifyAssets(restored,packed.assets);
    const multiScene=compose(restored,font,restoredFiles);
    assert(restoredFiles.size===2&&multiScene.hits.filter(h=>h.kind==='image').length===2,'Båda bilderna kan markeras efter import');
    assert(multiScene.items.findIndex(item=>item.id==='second')<multiScene.items.findIndex(item=>item.id==='image'),'Den fria bilden hamnar bakom texten');
    const roundtrip=switchFormat(switchFormat(restored,'a4'),'a5-landscape');
    assert(roundtrip.images.length===2&&roundtrip.images[1].y===66,'Varje bild behåller sitt formatläge');
    assert((await PDFDocument.load(await makePDF(multiScene,restored))).getPageCount()===1,'PDF med flera bilder');
    pass('Äldre skyltar och flera bilder med skyltfil, formatbyte och PDF');
    const offerDoc=newDocument('message'),splash=newSplash();
    const legacyOffer={...offerDoc};delete legacyOffer.splashes;
    assert(normalizeDocument(legacyOffer).splashes.length===0,'Äldre skylt utan prissplash');
    offerDoc.splashes.push(splash);
    {
      const legacy=structuredClone(offerDoc);
      delete legacy.splashStyle;
      delete legacy.splashes[0].splashStyle;
      legacy.theme='wow';
      const restored=normalizeDocument(legacy);
      assert(restored.theme==='none'&&restored.splashStyle==='wow'&&restored.splashes[0].splashStyle==='wow','Tidigare pyntval följer med');
      for(const type of ['price','message']){
        const doc={...restored,type,theme:'winter-frame'};
        const base=compose({...doc,theme:'none'},font,files);
        const winter=compose(doc,font,files);
        assert(winter.items.length>base.items.length,'Vinterram kombineras med Wow');
        const plain={...doc,splashStyle:'none',splashes:doc.splashes.map(layer=>({...layer,splashStyle:'none'}))};
        const undecorated=compose(plain,font,files);
        assert(winter.items.length>undecorated.items.length,'Splashpynt kan tas bort oberoende av bakgrunden');
        assert(JSON.stringify(winter.hits)===JSON.stringify(undecorated.hits),'Placering och storlek bevaras');
      }
      pass('Separat bakgrund och splashpynt, även för äldre skyltar');
    }
    const oldSplashDoc=structuredClone(offerDoc);
    Object.assign(oldSplashDoc.splashes[0].price,{headline:'Kolla priset!',original:'699',showOriginal:true});
    const migratedSplashDoc=normalizeDocument(oldSplashDoc);
    assert(!migratedSplashDoc.splashes[0].price.headline&&!migratedSplashDoc.splashes[0].price.showOriginal,'Äldre fria splashar öppnas utan rubrik och ordinarie pris');
    assert(JSON.stringify(compose(migratedSplashDoc,font,files).items)===JSON.stringify(compose(offerDoc,font,files).items),'Samma utskriftsunderlag för nya och äldre fria splashar');
    for(const format of ['a4','a5-landscape']){
      const sign=switchFormat(offerDoc,format);
      const base=compose({...sign,splashes:[]},font,files);
      const decorated=compose(sign,font,files);
      assert(!decorated.error&&decorated.hits.at(-1).id===splash.id,'Prissplash överst');
      assert(JSON.stringify(decorated.items.slice(0,base.items.length))===JSON.stringify(base.items),'Skylten under prissplashen ligger kvar');
      assert((await PDFDocument.load(await makePDF(decorated,sign))).getPageCount()===1,'Prissplash i PDF');
    }
    const variant=switchFormat(offerDoc,'a5-landscape');
    Object.assign(variant.splashes[0],{x:10,y:15,size:85});
    variant.splashes[0].price.price='19,90';
    const portrait=switchFormat(normalizeDocument(variant),'a4');
    assert(portrait.splashes[0].x===splash.x&&portrait.splashes[0].size===splash.size&&portrait.splashes[0].price.price==='19,90','Formatberoende placering, gemensamt pris');
    pass('Fri prissplash över text med sparade formatplaceringar och PDF');
    let printCalls=0;const append=document.body.append.bind(document.body);
    document.body.append=(...nodes)=>{append(...nodes);for(const node of nodes)if(node.tagName==='IFRAME'){node.contentWindow.print=()=>{printCalls++;assert(node.contentDocument.querySelector('svg'),'Utskriftsoriginalet saknas');node.remove();};}};
    try {await printSheet(landscape,d,'single',false);}finally{document.body.append=append;}
    assert(printCalls===1,'Endast en utskriftsdialog');pass('Utskriftsflödet anropar print exakt en gång efter laddat original');
    const blocks=[block('headline','Ett'),block('subtitle','Två'),block('body','Tre')];
    const moved=reorderBlocks(blocks,blocks[0].id);
    assert(moved[2]===blocks[0]&&moved[0]===blocks[1]&&new Set(moved.map(b=>b.id)).size===3,'Flytta sist');
    assert(reorderBlocks(moved,blocks[0].id,blocks[1].id)[0]===blocks[0],'Flytta först');
    assert(reorderBlocks(blocks,'saknas')===blocks,'Okänt block');
    const rows=blocks.map((b,i)=>({id:b.id,y:i*100,h:80}));
    assert(insertionBefore(rows,blocks[0].id,170)===blocks[2].id,'Placering mellan rader');
    assert(insertionBefore(rows,blocks[0].id,300)===null,'Placering sist');
    assert(insertionBefore(rows,blocks[2].id,0)===blocks[0].id,'Placering först');
    pass('Dragsortering behåller block och text, med rätt insättningsplats');
    for(const format of Object.keys(formats))for(const shape of ['square','circle','rounded','organic']) {
      const image={assetId:'test',shape,size:40,x:30,y:20,zoom:1.4,focusX:65,focusY:30};
      const {width,height}=documentSize(format),initial=frameBounds(image,width,height);
      const center=b=>[b.x+b.w/2,b.y+b.h/2];
      for(const size of [18,80,110,120]) {
        const next=resizeImageCentered(image,{size},format),bounds=frameBounds(next,width,height);
        assert(center(bounds).every((v,i)=>near(v,center(initial)[i])),'Storlek från mitten');
        assert(next.zoom===image.zoom&&next.focusX===image.focusX&&next.focusY===image.focusY,'Beskärning bevaras');
        assert(near(resizeImageCentered(next,{size:40},format).x,image.x),'Tur/retur');
      }
      const changed=frameBounds(resizeImageCentered(image,{shape:shape==='rounded'?'circle':'rounded'},format),width,height);
      assert(center(changed).every((v,i)=>near(v,center(initial)[i])),'Byte av form från mitten');
      const centered=frameBounds(centerImage(image,format),width,height);
      assert(near(centered.x+centered.w/2,width/2)&&near(centered.y+centered.h/2,height/2),'Centrera på skylten');
      assert(centerImage(image,format,'horizontal').y===image.y,'Horisontell centrering behåller höjd');
    }
    pass('Bildstorlek, formbyte och centrering i samtliga sex format');
    const invalid={...d,blocks:[{...d.blocks[0],size:Infinity}]};let rejected=false;try{normalizeDocument(invalid);}catch{rejected=true;}assert(rejected,'Ogiltig storlek måste stoppas');pass('Ogiltig import stoppas');
    document.querySelector('#preview').innerHTML=signSVG(compose({...d,images:[{...d.images[0],x:25,y:12}]},font,files),d,'qa');
    out.textContent+=`\n\nKLART: ${checks} kontrollgrupper godkända.`;
  } catch(e){out.textContent+='\n\nFEL: '+e.stack;}
};
