// The editor is a static sibling of WordPress. The session endpoint also
// discovers the REST URL on installations with plain permalinks.
export async function wordpressSession() {
  const response=await fetch('/wp-admin/admin-ajax.php?action=jordnara_mallbibliotek',{cache:'no-store'});
  if(response.status===400||response.status===404)return null;
  if(!response.ok)throw Error('Kunde inte nå WordPress. Försök igen.');
  const session=await response.json();
  if(!session?.endpoint)return null;
  if(new URL(session.endpoint).origin!==location.origin)throw Error('WordPress och Skyltstudion måste använda samma domän.');
  return session;
}

async function request(session,id,options={}) {
  const url=new URL(session.endpoint);
  if(id){
    if(url.searchParams.has('rest_route'))url.searchParams.set('rest_route',url.searchParams.get('rest_route')+'/'+encodeURIComponent(id));
    else url.pathname=url.pathname.replace(/\/$/,'')+'/'+encodeURIComponent(id);
  }
  const response=await fetch(url,{cache:'no-store',...options,headers:{
    ...(options.method?{'Content-Type':'application/json','X-WP-Nonce':session.nonce}:{}),
  }});
  if(!response.ok){
    if(response.status===401||response.status===403)throw Error('Logga in i WordPress med ett konto som får publicera kampanjmallar.');
    const body=await response.json().catch(()=>({}));
    throw Error(body.message||'Kunde inte läsa eller spara kampanjmallen.');
  }
  return response.json();
}
export const wordpressCatalog=session=>request(session);
export async function wordpressTemplate(session,id) {
  const record=await request(session,id);
  await Promise.all(Object.values(record.assets).map(async asset=>{
    const response=await fetch(asset.url);
    if(!response.ok)throw Error('Kunde inte hämta mallbilden '+asset.name+'.');
    const blob=await response.blob();
    asset.data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error('Kunde inte läsa mallbilden.'));
      reader.readAsDataURL(blob);
    });
    delete asset.url;
  }));
  return record;
}
export async function writeWordpress(record,method) {
  const session=await wordpressSession();
  if(!session?.nonce)throw Error('Logga in i WordPress med ett konto som får publicera kampanjmallar.');
  return request(session,record.id,{method,body:JSON.stringify(method==='DELETE'?{revision:record.revision}:record)});
}
