export type StoredMedia={id:number;url:string;name:string;alt:string;caption:string;credit:string;content_type:string;is_cover:boolean};
export type PendingPDF={id:string;file:File};
export function hasBodyText(html:string){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('figcaption,script,style').forEach(node=>node.remove());return !!doc.body.textContent?.replace(/\u00a0/g,' ').trim()}
export function documentForm(payload:Record<string,unknown>,field:'body'|'about',images:Map<string,File>,pdfs:PendingPDF[],hasSavedAttachments:boolean){
 const html=String(payload[field]||'');const doc=new DOMParser().parseFromString(html,'text/html');const ids=new Set(Array.from(doc.querySelectorAll('figure[data-upload-id]'),node=>node.getAttribute('data-upload-id')||''));
 if((ids.size||pdfs.length||doc.querySelector('img')||hasSavedAttachments)&&!hasBodyText(html))throw Error('Add body text before saving images or attachments. Captions and the title do not count.');
 const form=new FormData();const json=JSON.stringify(payload);form.set('payload',json);let bytes=new Blob([json]).size;
 for(const id of ids){const file=images.get(id);if(!file)throw Error('A local image is missing. Reattach it before saving.');form.set('image:'+id,file);bytes+=file.size}
 for(const item of pdfs){form.set('pdf:'+item.id,item.file);bytes+=item.file.size}
 if(bytes>4_000_000)throw Error('The document and its new attachments must total less than 4 MB. Choose smaller files.');
 return form;
}
