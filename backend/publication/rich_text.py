"""HTML shared by article and publication editors."""
import re
from html import escape
import bleach
from bleach.css_sanitizer import CSSSanitizer

TAGS=['p','div','br','h2','h3','strong','b','em','i','u','s','span','mark','blockquote','ul','ol','li','a','figure','img','figcaption','hr','section']

def clean_rich_text(value):
 def attribute(tag,name,value):
  if name=='style' and tag in ['p','div','h2','h3','span','mark']:return True
  if tag=='a' and name=='href':return value.startswith(('/', 'https://','http://','mailto:','tel:')) and not value.startswith('//')
  if tag=='a' and name=='title':return True
  if tag=='a' and name=='data-auto-link':return value=='true'
  if tag=='img' and name=='src':return bool(re.fullmatch(r'/api/(?:public/)?media/[0-9]+/',value))
  if tag=='img' and name in ['alt','title']:return True
  if tag=='figure':
   if name=='data-media-id':return value.isdigit()
   if name=='data-youtube-id':return bool(re.fullmatch(r'[A-Za-z0-9_-]{11}',value))
   if name=='data-align':return value in ['left','center','right']
   if name=='data-size':return value in ['25%','40%','50%','75%','100%']
  if tag=='section' and name=='class':return value=='document-highlight'
  return False
 css=CSSSanitizer(allowed_css_properties=['color','background-color','font-family','font-size','font-weight','font-style','text-decoration','text-align','line-height','margin-left','margin-top','margin-bottom'])
 cleaned=bleach.clean(value,tags=TAGS,attributes=attribute,protocols=['http','https','mailto','tel'],css_sanitizer=css,strip=True)
 # Story links always open separately. Inject these trusted attributes after
 # sanitizing so editor-provided target/rel values can never override them.
 cleaned=re.sub(r'<a(?=[\s>])','<a target="_blank" rel="noopener noreferrer"',cleaned)
 return re.sub(r'<img\b(?![^>]*\bsrc=)[^>]*>','',cleaned)

def publication_html(value):
 # Older publication settings were plain text. Preserve their line breaks and
 # literal characters when loading them into the editor and public HTML view.
 if not value:return ''
 if not re.search(r'</?(?:'+ '|'.join(TAGS)+r')\b',value,re.IGNORECASE):
  return '<p>'+escape(value).replace('\r\n','\n').replace('\r','\n').replace('\n','<br>')+'</p>'
 return clean_rich_text(value)
