import '../../shared/document.css';
import './globals.css';
import PublicNav from './PublicNav';

export const dynamic='force-dynamic';
export const metadata={metadataBase:new URL(process.env.SITE_URL||'http://localhost:3000'),title:'DanceTheorist',description:'Ideas. Encounters. Reflections.'};

export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><PublicNav/>{children}</body></html>;
}
