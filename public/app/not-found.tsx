import Link from 'next/link';
import PublicNav from './PublicNav';

export default function NotFound(){
 return <><PublicNav/><main className="not-found-page"><section aria-labelledby="not-found-title"><h1 id="not-found-title">The page you’re looking for is unavailable.</h1><p>The link may have changed or the page may no longer be available.</p><Link className="not-found-link" href="/">Back to the journal</Link></section></main></>
}
