export type StoredMedia={id:number;url:string;preview?:string;name:string;alt:string;caption:string;credit:string;content_type:string;is_cover:boolean};
export function hasBodyText(html:string){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('figcaption,script,style').forEach(node=>node.remove());return !!doc.body.textContent?.replace(/\u00a0/g,' ').trim()}
export function documentForm(payload:Record<string,unknown>,field:'body'|'about',images:Map<string,File>){
 const html=String(payload[field]||'');const doc=new DOMParser().parseFromString(html,'text/html');const ids=new Set(Array.from(doc.querySelectorAll('figure[data-upload-id]'),node=>node.getAttribute('data-upload-id')||''));
 const unmarked=Array.from(doc.querySelectorAll<HTMLImageElement>('img[src^="blob:"],img[src^="data:"]')).filter(image=>!image.closest('figure[data-upload-id]'));
 let normalizedHtml=html;
 if(unmarked.length){
  const available=Array.from(images.keys()).filter(id=>!ids.has(id));
  if(unmarked.length!==1||available.length!==1)throw Error('A temporary image could not be matched to its upload. Remove it and use Attach image again.');
  const image=unmarked[0],figure=image.closest('figure')||doc.createElement('figure');
  figure.setAttribute('data-upload-id',available[0]);figure.setAttribute('data-align',figure.getAttribute('data-align')||'center');figure.setAttribute('data-size',figure.getAttribute('data-size')||'100%');figure.removeAttribute('data-media-id');
  if(!image.closest('figure')){image.replaceWith(figure);figure.append(image)}
  ids.add(available[0]);normalizedHtml=doc.body.innerHTML;
 }
 if((ids.size||doc.querySelector('img'))&&!hasBodyText(html))throw Error('Add body text before saving images. Captions and the title do not count.');
 const form=new FormData();const json=JSON.stringify(normalizedHtml===html?payload:{...payload,[field]:normalizedHtml});form.set('payload',json);let bytes=new Blob([json]).size;
 for(const id of ids){const file=images.get(id);if(!file)throw Error('A local image is missing. Reattach it before saving.');form.set('image:'+id,file);bytes+=file.size}
 if(bytes>4_000_000)throw Error('The document and its new images must total less than 4 MB. Choose smaller files.');
 return form;
}
