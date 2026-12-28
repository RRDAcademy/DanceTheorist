export type StoredMedia={id:number;url:string;preview?:string;name:string;alt:string;caption:string;credit:string;content_type:string;is_cover:boolean};
export type PendingImage={file:File;previewUrl:string};
export function hasBodyText(html:string){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('figcaption,script,style').forEach(node=>node.remove());return !!doc.body.textContent?.replace(/\u00a0/g,' ').trim()}
export function documentForm(payload:Record<string,unknown>,field:'body'|'about',images:Map<string,PendingImage>){
 const html=String(payload[field]||'');const doc=new DOMParser().parseFromString(html,'text/html');const ids=new Set<string>();
 const byPreview=new Map(Array.from(images,([id,image])=>[image.previewUrl,id]));let changed=false;
 for(const image of Array.from(doc.querySelectorAll<HTMLImageElement>('img[src^="blob:"],img[src^="data:"]'))){
  const figure=image.closest('figure');const markedId=figure?.getAttribute('data-upload-id')||'';
  if(figure&&figure.querySelectorAll('img').length>1)throw Error('Each attached image needs its own image block. Reattach the images in separate blocks before saving.');
  // A figure's upload ID is authoritative. If an editor reparse dropped that
  // marker, recover it only from the exact object URL created for the file.
  const id=images.has(markedId)?markedId:byPreview.get(image.getAttribute('src')||'');
  if(!id)throw Error('A temporary image is no longer linked to its selected file. Remove that image and attach it again.');
  const target=figure||doc.createElement('figure');
  if(!figure){image.replaceWith(target);target.append(image);changed=true}
  if(target.getAttribute('data-upload-id')!==id){target.setAttribute('data-upload-id',id);changed=true}
  if(!target.hasAttribute('data-align')){target.setAttribute('data-align','center');changed=true}
  if(!target.hasAttribute('data-size')){target.setAttribute('data-size','100%');changed=true}
  if(target.hasAttribute('data-media-id')){target.removeAttribute('data-media-id');changed=true}
  ids.add(id);
 }
 // Reject stale upload markers instead of silently sending an incomplete form.
 for(const figure of Array.from(doc.querySelectorAll<HTMLElement>('figure[data-upload-id]'))){
  const id=figure.getAttribute('data-upload-id')||'';
  if(!id||!images.has(id)||!figure.querySelector('img'))throw Error('A local image is missing its upload. Remove it and attach the image again.');
  ids.add(id);
 }
 if((ids.size||doc.querySelector('img'))&&!hasBodyText(html))throw Error('Add body text before saving images. Captions and the title do not count.');
 const normalizedHtml=changed?doc.body.innerHTML:html;const form=new FormData();const json=JSON.stringify(normalizedHtml===html?payload:{...payload,[field]:normalizedHtml});form.set('payload',json);let bytes=new Blob([json]).size;
 for(const id of ids){const pending=images.get(id);if(!pending)throw Error('A local image is missing. Reattach it before saving.');form.set('image:'+id,pending.file);bytes+=pending.file.size}
 if(bytes>4_000_000)throw Error('The document and its new images must total less than 4 MB. Choose smaller files.');
 return form;
}
