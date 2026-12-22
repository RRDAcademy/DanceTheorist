import Link from 'next/link';
export default function PublicNav(){return <nav className="public-nav" aria-label="Main navigation"><div className="public-nav-brand"><Link href="/">DANCE<strong>THEORIST</strong></Link></div><div className="toolbar"><Link className="public-nav-journal-desktop" href="/">Journal</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link></div></nav>}
