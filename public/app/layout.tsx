import '../../shared/document.css';
export const dynamic='force-dynamic';
import './globals.css';export const metadata={metadataBase:new URL(process.env.SITE_URL||'http://localhost:3000'),title:'DanceTheorist',description:'Ideas. Encounters. Reflections.'};export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}