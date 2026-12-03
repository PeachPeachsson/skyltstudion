import {React as R} from '../vendor/engine.js';
import {readGraphic} from './campaign.js';

const h=R.createElement;
// Personal uploads belong to the open studio tab, including when switching signs.
const personalPictures=new Map();
const personalCategory='Mina Bilder';
export const catalogCategories=entries=>[...new Set([...entries.map(e=>e.category),'Höst'])];
export const catalogURL=new URL('../bildbibliotek.json',import.meta.url);
export async function loadCatalog(){
  const response=await fetch(catalogURL,{cache:'no-cache'});
  if(!response.ok)throw Error('Bildbiblioteket kunde inte hämtas.');
  const entries=await response.json();
  if(!Array.isArray(entries)||entries.some(e=>!e||!e.name||!e.category||typeof e.src!=='string'))throw Error('Bildbiblioteket kunde inte läsas.');
  return entries;
}
export async function libraryPicture(entry){
  const url=new URL(entry.src,catalogURL);
  const response=await fetch(url);
  if(!response.ok)throw Error('Pyntet kunde inte öppnas.');
  const blob=await response.blob();
  const file=new File([blob],entry.name,{type:blob.type});
  return readGraphic(file);
}

// Keep catalog edits separate from the shared originals. Use a short key even
// for catalog entries containing an entire PNG as a data URL.
async function catalogItem(entry){
  const identity=JSON.stringify([entry.name,entry.category,entry.src]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
  const key='jordnara.picture.'+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  return {key,entry,name:entry.name,src:new URL(entry.src,catalogURL).href,category:entry.category};
}

function catalogCategory(item){
  try{
    const category=localStorage.getItem(item.key);
    return category===null?item.category:category;
  }catch{return item.category;}
}

export function PicturePicker({onPick,onUpload,onClose,title='Lägg till bild/grafik',placeLabel='Placera i layout',multiple=false,accept='image/jpeg,image/png,image/webp'}){
  const dialog=R.useRef(null),input=R.useRef(null);
  const [entries,setEntries]=R.useState(null),[category,setCategory]=R.useState('');
  const [selectedKey,setSelectedKey]=R.useState(null),[notice,setNotice]=R.useState('');
  const [error,setError]=R.useState(''),[busy,setBusy]=R.useState(false);
  const [,refresh]=R.useReducer(count=>count+1,0);
  R.useEffect(()=>{
    let mounted=true;
    const el=dialog.current;el.showModal();
    loadCatalog().then(items=>Promise.all(items.map(catalogItem)))
      .then(items=>{if(mounted)setEntries(items);}).catch(e=>{if(mounted)setError(e.message);});
    const sync=e=>{if(!e.key||e.key.startsWith('jordnara.picture.'))refresh();};
    window.addEventListener('storage',sync);
    return ()=>{mounted=false;el.close();window.removeEventListener('storage',sync);};
  },[]);
  async function choose(get,fromLibrary){
    setError('');setBusy(true);
    try {
      const assets=await get();
      await onPick(assets,fromLibrary);
      if(!fromLibrary)for(const asset of assets){
        if(!personalPictures.has(asset.data))personalPictures.set(asset.data,{
          key:crypto.randomUUID(),asset,name:asset.name,src:asset.data,category:personalCategory
        });
      }
      onClose();
    }
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const personal=[...personalPictures.values()].reverse();
  const catalog=(entries??[]).map(item=>({...item,category:catalogCategory(item)})).filter(item=>item.category);
  const categories=[...new Set([personalCategory,...catalogCategories(entries??[]),...catalog.map(item=>item.category),...personal.map(item=>item.category)])];
  const shown=[...personal,...catalog].filter(item=>!category||item.category===category);
  const selected=shown.find(item=>item.key===selectedKey);

  function changeCategory(destination){
    if(!selected)return;
    const removing=!destination;
    if(removing&&!window.confirm('Ta bort ”'+selected.name+'” ur bildbiblioteket '+(selected.asset?'i den här fliken':'i den här webbläsaren')+'?'))return;
    if(selected.asset){
      if(removing)personalPictures.delete(selected.src);
      else personalPictures.set(selected.src,{...selected,category:destination});
    }else{
      try{
        if(destination===selected.entry.category)localStorage.removeItem(selected.key);
        else localStorage.setItem(selected.key,destination);
      }catch{setError('Ändringen kunde inte sparas i den här webbläsaren.');return;}
    }
    setError('');
    if(removing)setSelectedKey(null);
    else setCategory(destination);
    setNotice(removing?selected.name+' har tagits bort.':selected.name+' har flyttats till '+destination+'.');
    refresh();
  }
  return h('dialog',{className:'dialog wide picture-picker',ref:dialog,onCancel:e=>{e.preventDefault();e.stopPropagation();if(!busy)onClose();}},
    h('div',{className:'dialog-head'},h('h2',null,title),h('button',{className:'button',onClick:onClose,disabled:busy},'Stäng')),
    h('fieldset',{disabled:busy},
      h('div',{className:'picture-sources'},h('h3',null,'Bildbibliotek'),h('button',{className:'button picture-upload',onClick:()=>input.current.click()},'Ladda upp egen bild')),
      h('input',{hidden:true,type:'file',ref:input,accept,multiple,onChange:e=>{
        const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
        choose(async()=>{const assets=[];for(const file of files)assets.push(await onUpload(file));return assets;},false);
      }}),
      h('div',{className:'filter-tabs',role:'group','aria-label':'Kategori'},
        ['',...categories].map(c=>h('button',{key:c,className:'button'+(category===c?' chosen':''),'aria-pressed':category===c,
          onClick:()=>{setCategory(c);setSelectedKey(null);setNotice('');}},c||'Alla'))),
      !selected&&shown.length>0&&h('p',{className:'hint'},'Markera en bild för att placera, flytta eller ta bort den.'),
      h('div',{className:'picture-grid'},
        shown.map(item=>h('button',{key:item.key,className:'picture-card','aria-pressed':item.key===selectedKey,
          onClick:()=>{setSelectedKey(item.key);setNotice('');setError('');}},
          h('img',{src:item.src,alt:'',loading:'lazy'}),h('span',null,item.name)))),
      !entries&&!error&&category!==personalCategory&&h('p',{role:'status'},'Hämtar bildbiblioteket…'),
      !shown.length&&(entries||category===personalCategory)&&h('p',{className:'hint'},
        category===personalCategory?'Bilder du laddar upp i den här fliken samlas här.':category?'Det finns inga bilder i den här kategorin ännu.':'Bildbiblioteket är tomt.'),
      selected&&h('div',{className:'picture-actions',role:'group','aria-label':selected.name},
        h('strong',null,selected.name),
        h('div',{className:'picture-action-row'},
          h('select',{'aria-label':'Flytta till kategori',value:'',onChange:e=>changeCategory(e.target.value)},
            h('option',{value:'',disabled:true},'Flytta till kategori…'),
            categories.filter(c=>c!==selected.category).map(c=>h('option',{key:c,value:c},c))),
          h('button',{className:'button danger',onClick:()=>changeCategory('')},'Ta bort ur biblioteket'),
          h('button',{className:'button confirm-yellow',onClick:()=>choose(async()=>[selected.asset??await libraryPicture(selected.entry)],!selected.asset)},placeLabel)),
        h('small',{className:'hint'},selected.asset?'Din uppladdade bild finns i den här fliken.':'Ändringar i biblioteket gäller den här webbläsaren.')),
      notice&&h('p',{className:'hint',role:'status'},notice),
      busy&&h('p',{role:'status'},'Öppnar bilden…'),error&&h('p',{role:'alert'},error)));
}
