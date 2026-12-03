import {clone,newDocument,normalizeDocument,switchFormat} from './model.js';

export const landscape='a5-landscape';

// A newly requested portrait format inherits the reviewed portrait composition.
export function atFormat(doc,format) {
  if(doc.otherOrientation&&(doc.format===landscape)!==(format===landscape)) {
    const {otherOrientation,alternateLayout,campaignBase,...previous}=doc;
    return {...switchFormat(otherOrientation,format),otherOrientation:previous,alternateLayout,campaignBase,
      id:doc.id,name:doc.name,price:doc.price};
  }
  if(doc.format===landscape&&format!==landscape&&!doc.variants[format]) {
    return switchFormat(switchFormat(doc,'a4'),format);
  }
  return switchFormat(doc,format);
}

export function messageDesign(source) {
  const {alternateLayout,campaignBase,...doc}=clone(source.type==='price'&&source.alternateLayout?source.alternateLayout:source);
  return {...doc,type:'message',campaignOffer:false};
}

export function offerDesign(source) {
  // The offer renderer supplies the live headline, product, price and comparison.
  const doc=clone(source);
  delete doc.alternateLayout;
  delete doc.campaignBase;
  if(doc.otherOrientation)doc.otherOrientation=offerDesign(doc.otherOrientation);
  doc.type='price';
  doc.campaignOffer=true;
  doc.blocks=[];
  doc.splashes=[];
  doc.layout.icon='none';
  for(const variant of Object.values(doc.variants))variant.layout.icon='none';
  doc.lockedLayers=(doc.lockedLayers||[]).filter(id=>doc.images.some(image=>image.id===id));
  return doc;
}

export function hasCampaign(doc) {
  return Boolean(doc.campaign||doc.alternateLayout||doc.campaignOffer||doc.campaignBase);
}

export function removeCampaign(current) {
  if(!hasCampaign(current))return current;
  if(!current.campaignBase&&!current.alternateLayout&&!current.campaignOffer)
    return {...current,campaign:null};
  // Older full-layout templates were saved without the preceding layout.
  const base=current.campaignBase||newDocument(current.type);
  return {...atFormat(base,current.format),type:current.type,id:current.id,name:current.name,price:current.price};
}

export function applyDecoration(campaign,current) {
  return {...removeCampaign(current),campaign};
}

export function applyLayout(record,current) {
  const message=messageDesign(normalizeDocument(record.document));
  const offer=record.document.alternateLayout?normalizeDocument(record.document.alternateLayout):offerDesign(message);
  const primary=current.type==='price'?offer:message;
  const other=current.type==='price'?message:offer;
  return {...atFormat(primary,current.format),alternateLayout:other,campaignBase:removeCampaign(current),id:current.id,name:current.name,price:clone(current.price)};
}

export function changeCampaignType(current,type) {
  if(current.type===type||!current.alternateLayout)return {...current,type};
  const {alternateLayout,campaignBase,...previous}=current;
  return {...atFormat(alternateLayout,current.format),alternateLayout:previous,campaignBase,id:current.id,name:current.name,price:current.price,type};
}
