export default function PublicCredit(){
 return <footer className="site-footer publication-footer">
  <div className="banner-introduction"><p className="banner-themes">{['Ideas','Education','Dance','Leadership','Research','Human Experience'].map((word,index,words)=><span key={word}>{word}{index===words.length-1?'.':','}</span>)}</p></div>
  <p className="public-credit">Built by <a href="https://cuthtech.online/r/dancetheorist" target="_blank" rel="noopener noreferrer">CuthTech</a></p>
 </footer>;
}
