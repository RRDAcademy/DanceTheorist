'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {clearJournalPosition} from './journalScroll';
export default function PublicNav(){
 const pathname=usePathname();
 const journalActive=pathname==='/'||pathname.startsWith('/stories')||pathname.startsWith('/categories');
 return <nav className="public-nav" aria-label="Main navigation"><div className="public-nav-brand"><Link href="/" onNavigate={clearJournalPosition} aria-label="DanceTheorist home"><img className="public-brand-logo" src="/logo.png" alt="DanceTheorist"/></Link></div><div className="toolbar"><Link className="public-nav-journal-desktop" href="/" onNavigate={clearJournalPosition} aria-current={journalActive?'page':undefined}>Journal</Link><Link href="/videos" onNavigate={clearJournalPosition} aria-current={pathname==='/videos'?'page':undefined}>Videos</Link><Link href="/about" onNavigate={clearJournalPosition} aria-current={pathname==='/about'?'page':undefined}>About</Link><Link href="/contact" onNavigate={clearJournalPosition} aria-current={pathname==='/contact'?'page':undefined}>Contact</Link></div></nav>
}
