import '../../shared/document.css';
import './globals.css';
import type {Viewport} from 'next';
import PublicAnalytics from './PublicAnalytics';
import PublicNav from './PublicNav';
import PublicCredit from './PublicCredit';

export const metadata={metadataBase:new URL(process.env.SITE_URL||'http://localhost:3000'),title:{default:'DanceTheorist',template:'%s | DanceTheorist'},description:'A journal exploring dance, education, ideas, research, leadership and human experience.'};
export const viewport:Viewport={themeColor:'#f8f5f0'};

export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><PublicNav/><div className="public-page-content">{children}</div><PublicCredit/><PublicAnalytics/></body></html>;
}
