import '../../shared/document.css';
export const dynamic='force-dynamic';
import './globals.css';import Admin from './Admin';export const metadata={title:'DanceTheorist',description:'Ideas. Encounters. Reflections.'};export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><Admin/>{children}</body></html>}