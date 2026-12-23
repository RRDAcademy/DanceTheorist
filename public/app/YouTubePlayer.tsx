export default function YouTubePlayer({videoId}:{videoId:string}){
 return <div className="appreciated-youtube-player"><iframe src={'https://www.youtube-nocookie.com/embed/'+videoId} title="YouTube video player" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div>;
}
