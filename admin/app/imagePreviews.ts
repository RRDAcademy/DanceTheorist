export type ImagePreview={id:number;preview?:string};

export function addImagePreviews(html:string,media:ImagePreview[]=[]){
 const previews=new Map(media.filter(item=>item.preview).map(item=>[item.id,item.preview!]));
 if(!previews.size)return html;
 return html.replace(/<figure\b[^>]*>/gi,tag=>{
  const id=tag.match(/\bdata-media-id=["'](\d+)["']/i)?.[1];
  const preview=id?previews.get(Number(id)):undefined;
  if(!preview||/\bdata-image-preview=/i.test(tag))return tag;
  return tag.replace(/>$/,' data-image-preview="'+preview+'">');
 });
}
