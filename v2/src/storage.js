const DB='jordnara-studio-v2';
function open() {return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('signs',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Mina skyltar kunde inte öppnas på den här datorn.'));});}
async function transaction(mode,fn) {const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('signs',mode),request=fn(tx.objectStore('signs'));tx.oncomplete=()=>{db.close();resolve(request.result);};tx.onerror=()=>{db.close();reject(Error('Kunde inte spara på den här datorn. Hämta en skyltfil för att behålla arbetet.'));};tx.onabort=tx.onerror;});}
export const listSaved=()=>transaction('readonly',s=>s.getAll());
export const saveRecord=record=>transaction('readwrite',s=>s.put(record));
export const deleteRecord=id=>transaction('readwrite',s=>s.delete(id));
function assetIds(doc) {
  return new Set([...(doc.otherOrientation?assetIds(doc.otherOrientation):[]),...(doc.campaignBase?assetIds(doc.campaignBase):[]),...(doc.alternateLayout?assetIds(doc.alternateLayout):[]),...(doc.images??[]).map(image=>image.assetId),...(doc.campaign?.elements||[]).map(e=>e.assetId)].filter(Boolean));
}
export function packedDocument(doc,files) {
  const assets=Object.fromEntries([...assetIds(doc)].map(id=>{
    if(!files.has(id))throw Error('Grafik saknas. Öppna bilden igen innan du sparar.');
    return [id,files.get(id)];
  }));
  return {kind:'jordnara-sign',version:2,document:structuredClone(doc),assets};
}
export const thumbnailURL=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
export function download(blob,name) {const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
export async function loadImage(data) {const image=new Image();image.src=data;await image.decode();return image;}
export async function readPicture(file) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Välj en JPG-, PNG- eller WebP-bild.');
  if(file.size>25*1024*1024)throw Error('Bilden är för stor. Välj en bild under 25 MB.');
  const url=URL.createObjectURL(file);
  try {
    const image=await loadImage(url);
    if(image.naturalWidth*image.naturalHeight>60e6)throw Error('Bilden är för stor att bearbeta. Välj en mindre bild.');
    const canvas=document.createElement('canvas'),scale=Math.min(1,6000/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return {name:file.name,width:canvas.width,height:canvas.height,data:canvas.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.94)};
  } finally {URL.revokeObjectURL(url);}
}
export async function verifyAssets(doc,assets) {
  const map=new Map();
  for(const id of assetIds(doc)) {
    const a=assets?.[id];
    if(!a||typeof a.data!=='string'||a.data.length>40e6||!/^data:image\/(png|jpeg);base64,/.test(a.data))throw Error('Skyltfilens bild saknas eller stöds inte.');
    const img=await loadImage(a.data);
    if(img.naturalWidth*img.naturalHeight>60e6)throw Error('Skyltfilens bild är för stor.');
    map.set(id,{name:typeof a.name==='string'?a.name:'Bild',data:a.data,width:img.naturalWidth,height:img.naturalHeight});
  }
  return map;
}
