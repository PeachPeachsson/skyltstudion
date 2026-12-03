import {catalogURL,loadCatalog,catalogCategories} from './picture-library.js';
import {readGraphic} from './campaign.js';
import {download} from './storage.js';

const byId=id=>document.getElementById(id);
const category=byId('category'),input=byId('files'),status=byId('status');
let entries=[],baseline='',busy=false;
const content=()=>JSON.stringify(entries,null,2)+'\n';
function controls(){
  byId('add').disabled=busy||!baseline;
  for(const id of ['save','download'])byId(id).disabled=busy||!baseline||content()===baseline;
}
function render(){
  const gallery=byId('gallery'),list=byId('categories');
  gallery.replaceChildren();list.replaceChildren();
  for(const name of catalogCategories(entries)){
    const option=document.createElement('option');option.value=name;list.append(option);
    const heading=document.createElement('h2');heading.textContent=name;
    const grid=document.createElement('div');grid.className='picture-grid';
    for(const entry of entries.filter(e=>e.category===name)){
      const card=document.createElement('div');card.className='picture-card';
      const img=document.createElement('img');img.src=new URL(entry.src,catalogURL);img.loading='lazy';img.alt='';
      const label=document.createElement('strong');label.textContent=entry.name;
      const remove=document.createElement('button');remove.className='button';remove.textContent='Ta bort';
      remove.onclick=()=>{if(busy)return;entries=entries.filter(e=>e!==entry);render();};
      card.append(img,label,remove);grid.append(card);
    }
    gallery.append(heading,grid);
  }
  controls();
}
async function run(fn){
  if(busy)return;busy=true;controls();status.textContent='';
  try{await fn();}catch(e){if(e.name!=='AbortError')status.textContent=e.message;}
  finally{busy=false;controls();}
}
byId('add').onclick=()=>{
  if(!category.value.trim()){status.textContent='Skriv en kategori för pyntet.';category.focus();return;}
  input.click();
};
input.onchange=()=>{
  const files=Array.from(input.files),group=category.value.trim();input.value='';
  run(async()=>{
    const added=[];
    for(const file of files){
      const asset=await readGraphic(file);
      added.push({name:file.name.replace(/\.[^.]+$/,''),category:group,src:asset.data});
    }
    entries.push(...added);render();
    status.textContent='Pyntet är tillagt. Spara eller hämta biblioteksfilen.';
  });
};
byId('download').onclick=()=>{
  download(new Blob([content()],{type:'application/json'}),'bildbibliotek.json');
  status.textContent='Lägg den hämtade filen i Skyltstudions v2-mapp.';
};
const save=byId('save');
save.hidden=typeof window.showOpenFilePicker!=='function';
if(save.hidden)save.style.display='none';
save.onclick=()=>run(async()=>{
  const [handle]=await window.showOpenFilePicker({types:[{description:'Bildbibliotek',accept:{'application/json':['.json']}}]});
  const file=await handle.getFile();
  if(file.name!=='bildbibliotek.json'||JSON.stringify(JSON.parse(await file.text()),null,2)+'\n'!==baseline)
    throw Error('Välj projektets bildbibliotek.json. Om filen har ändrats, hämta dina ändringar som en separat fil.');
  const stream=await handle.createWritable();await stream.write(content());await stream.close();
  baseline=content();status.textContent='Biblioteket är sparat i projektet.';
});
run(async()=>{entries=await loadCatalog();baseline=content();render();});
