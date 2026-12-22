"""Plain-text opening lines for journal cards, derived by the backend."""
from html.parser import HTMLParser

class StoryText(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True)
  self.parts=[]
  self.hidden=0
 def handle_starttag(self,tag,attrs):
  if tag in ['script','style']:self.hidden+=1
  elif tag in ['p','div','br','h1','h2','h3','h4','li','blockquote']:self.parts.append(' ')
 def handle_endtag(self,tag):
  if tag in ['script','style']:self.hidden=max(0,self.hidden-1)
  elif tag in ['p','div','h1','h2','h3','h4','li','blockquote']:self.parts.append(' ')
 def handle_data(self,value):
  if not self.hidden:self.parts.append(value)

def plain_text(html):
 parser=StoryText();parser.feed(html)
 return ' '.join(''.join(parser.parts).split())

def story_preview(article,limit=2000):
 sections=[]
 for block in article.blocks or []:
  if not isinstance(block,dict) or block.get('type')=='image':continue
  text=block.get('text','')
  text=' '.join(text.split()) if block.get('type')=='quote' else plain_text(text)
  if not text:continue
  heading=block.get('heading','').strip()
  sections.append(' '.join(part for part in ([text,heading] if block.get('type')=='quote' else [heading,text]) if part))
 text=' '.join(sections) if sections else plain_text(article.body)
 if not text:return ''
 if len(text)>limit:
  prefix=text[:limit]
  text=prefix.rsplit(' ',1)[0] if ' ' in prefix and text[limit]!=' ' else prefix
 return text.rstrip(' .…')+'...'
