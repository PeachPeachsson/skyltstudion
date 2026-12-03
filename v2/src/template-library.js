import {wordpressSession,wordpressCatalog,wordpressTemplate,writeWordpress} from './wordpress-library.js';
import {checkCampaign} from './campaign.js';
import {packedDocument,verifyAssets} from './storage.js';

async function records(mode, action) {
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('jordnara-kampanjmallar',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('templates',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(Error('Mallbiblioteket kunde inte öppnas.'));
  });
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('templates',mode), req=action(tx.objectStore('templates'));
    tx.oncomplete=()=>{db.close();resolve(req.result);};
    tx.onabort=tx.onerror=()=>{db.close();reject(Error('Mallbiblioteket kunde inte uppdateras.'));};
  });
}
export const templates=()=>records('readonly',store=>store.getAll());
export const saveTemplate=record=>records('readwrite',store=>store.put(record));
export function deleteTemplate(id,onlyPublishedCopy=false) {
  return records('readwrite',store=>{
    const current=store.get(id);
    current.onsuccess=()=>{
      if(current.result && (!onlyPublishedCopy || current.result.publishedCopy))store.delete(id);
    };
    return current;
  });
}
export function packTemplate(campaign,files) {
  checkCampaign(campaign);
  const {assets}=packedDocument({campaign},files);
  const size=Object.values(assets).reduce((total,asset)=>total+asset.data.length,0);
  if(size>100e6)throw Error('Mallens bilder är för stora tillsammans. Minska storleken på en bild eller ta bort ett element.');
  return {kind:'jordnara-kampanj',version:1,campaign,assets};
}
export async function unpackTemplate(record) {
  if(record.kind!=='jordnara-kampanj'||record.version!==1)throw Error('Välj en kampanjmall från Skyltstudion.');
  checkCampaign(record.campaign);
  return {campaign:structuredClone(record.campaign),files:await verifyAssets({campaign:record.campaign},record.assets)};
}

export function packLayout(name,doc,files) {
  const {document,assets}=packedDocument({...doc,name},files);
  return {kind:'jordnara-kampanj',version:2,id:crypto.randomUUID(),name,document,assets};
}

const catalog=new URL('../api/kampanjmallar',import.meta.url);
export async function sharedLibrary() {
  if(document.querySelector('meta[name=skyltstudion-test]')){
    const session=await wordpressSession();
    if(!session)return {templates:[],publish:false};
    return {...await wordpressCatalog(session),session,publish:session.nonce?'wordpress':false};
  }
  const response=await fetch(catalog,{cache:'no-store'});
  if(response.status===404)return {templates:[],publish:false};
  if(!response.ok)throw Error('Det gemensamma mallbiblioteket kunde inte hämtas.');
  return response.json();
}
export async function sharedTemplate(id,session) {
  if(session)return wordpressTemplate(session,id);
  const response=await fetch(catalog.href+'/'+encodeURIComponent(id));
  if(!response.ok)throw Error('Den delade mallen kunde inte öppnas.');
  return response.json();
}
export async function publishTemplate(record,password,mode) {
  if(mode==='wordpress')return writeWordpress(record,'POST');
  const response=await fetch(catalog,{method:'POST',headers:{'Content-Type':'application/json',...(password?{Authorization:'Bearer '+password}:{})},body:JSON.stringify(record)});
  if(!response.ok)throw Error(response.status===403?'Fel publiceringsnyckel.':response.status===413?'Mallen är för stor för att delas.':'Mallen kunde inte publiceras.');
}

export const unpublishTemplate=record=>writeWordpress(record,'DELETE');
