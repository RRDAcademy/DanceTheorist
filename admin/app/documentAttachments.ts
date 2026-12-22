export type StoredMedia={id:number;url:string;name:string;alt:string;caption:string;credit:string;content_type:string;is_cover:boolean};
export function hasBodyText(html:string){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('figcaption,script,style').forEach(node=>node.remove());return !!doc.body.textContent?.replace(/\u00a0/g,' ').trim()}
export function documentForm(payload:Record<string,unknown>,field:'body'|'about',images:Map<string,File>){
 const html=String(payload[field]||'');const doc=new DOMParser().parseFromString(html,'text/html');const ids=new Set(Array.from(doc.querySelectorAll('figure[data-upload-id]'),node=>node.getAttribute('data-upload-id')||''));
 if(Array.from(doc.querySelectorAll('img[src^="blob:"],img[src^="data:"]')).some(image=>!image.closest('figure[data-upload-id]')))throw Error('An image was not attached to this save. Paste it again or use Attach image.');
 if((ids.size||doc.querySelector('img'))&&!hasBodyText(html))throw Error('Add body text before saving images. Captions and the title do not count.');
 const form=new FormData();const json=JSON.stringify(payload);form.set('payload',json);let bytes=new Blob([json]).size;
 for(const id of ids){const file=images.get(id);if(!file)throw Error('A local image is missing. Reattach it before saving.');form.set('image:'+id,file);bytes+=file.size}
 if(bytes>4_000_000)throw Error('The document and its new images must total less than 4 MB. Choose smaller files.');
 return form;
}
