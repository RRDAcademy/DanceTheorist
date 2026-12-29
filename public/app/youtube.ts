const VIDEO_ID=/^[A-Za-z0-9_-]{11}$/;
const HOSTS=new Set(['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtu.be','youtube-nocookie.com','www.youtube-nocookie.com']);

export function extractYouTubeId(value:string):string|null{
 const input=value.trim();
 if(VIDEO_ID.test(input))return input;
 if(input.length>2048)return null;
 let url:URL;
 try{url=new URL(input)}catch{return null}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port||!HOSTS.has(url.hostname.toLowerCase()))return null;
 const parts=url.pathname.split('/').filter(Boolean);
 let candidate='';
 if(url.hostname==='youtu.be'||url.hostname==='www.youtu.be')candidate=parts.length===1?parts[0]:'';
 else if(url.pathname==='/watch')candidate=url.searchParams.get('v')||'';
 else if(parts.length===2&&['embed','shorts','live'].includes(parts[0]))candidate=parts[1];
 return VIDEO_ID.test(candidate)?candidate:null;
}

export function renderYouTubeFigures(html:string):string{
 return html.replace(/<figure\b([^>]*)>\s*<\/figure>/gi,(figure,attributes:string)=>{
  const get=(name:string)=>attributes.match(new RegExp('(?:^|\\s)'+name+'="([^"]*)"','i'))?.[1]||'';
  const id=get('data-youtube-id');
  if(!VIDEO_ID.test(id))return figure;
  const align=['left','center','right'].includes(get('data-align'))?get('data-align'):'center';
  const size=['25%','40%','50%','75%','100%'].includes(get('data-size'))?get('data-size'):'100%';
  return `<figure class="youtube-video" data-youtube-id="${id}" data-align="${align}" data-size="${size}"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube video player" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></figure>`;
 });
}
