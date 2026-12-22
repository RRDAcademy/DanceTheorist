export type Block={type:'text'|'image'|'split'|'quote'|'highlight';text:string;heading?:string;media_id?:number|null;side?:string};
type Media={id:number;url:string;alt:string;caption:string;credit:string;content_type:string;is_cover?:boolean};
type Article={body:string;blocks?:Block[];media?:Media[]};

export default function ArticleContent({article}:{article:Article}) {
  const images=(article.media||[]).filter(item=>item.content_type.startsWith('image/'));
  const blocks=article.blocks||[];
  const hasLayoutText=blocks.some(block=>block.type!=='image'&&block.text.replace(/<[^>]*>/g,'').replace(/&(?:nbsp|#160|#x0*a0);/gi,' ').trim().length>0);
  const lead=images.find(item=>item.is_cover)||(hasLayoutText?blocks.map(block=>images.find(item=>item.id===block.media_id)).find(Boolean):images[0]);

  function picture(item:Media,className='article-secondary-image') {
    return <figure className={className} key={item.id}>
      <img src={item.url} alt={item.alt} loading={className==='article-lead-image'?'eager':'lazy'} fetchPriority={className==='article-lead-image'?'high':'auto'}/>
      {(item.caption||item.credit)&&<figcaption>{item.caption}{item.credit?' · '+item.credit:''}</figcaption>}
    </figure>;
  }

  return <div className="article-content article-reading-content">
    {lead&&picture(lead,'article-lead-image')}
    {!hasLayoutText?<>
      <div className="article-body" dangerouslySetInnerHTML={{__html:article.body}}/>
    </>:blocks.map((block,index)=>{
      const image=images.find(item=>item.id===block.media_id);
      const remainingImage=image&&image.id!==lead?.id?image:null;
      if(block.type==='image')return remainingImage?<section className="content-block block-image" key={index}>{picture(remainingImage)}</section>:null;
      const split=block.type==='split'&&remainingImage;
      return <section key={index} className={'content-block block-'+(block.type==='split'&&!split?'text':block.type)+(split&&block.side==='left'?' image-left':'')}>
        {block.type==='quote'?<blockquote><p>{block.text}</p>{block.heading&&<cite>{block.heading}</cite>}</blockquote>:<>
          {split&&picture(split)}
          <div>
            {block.heading&&<h2>{block.heading}</h2>}
            <div dangerouslySetInnerHTML={{__html:block.text}}/>
          </div>
        </>}
      </section>;
    })}
  </div>;
}
