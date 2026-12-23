import type {MetadataRoute} from 'next';

export default function robots():MetadataRoute.Robots{
 const origin=process.env.SITE_URL;
 let sitemap:string|undefined;
 if(origin){try{sitemap=new URL('/sitemap.xml',origin).toString()}catch{}}
 return {rules:{userAgent:'*',allow:'/'},...(sitemap?{sitemap}:{})};
}
