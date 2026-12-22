"""HTML shared by article and publication editors."""
import re
from html import escape
import bleach

TAGS=['p','div','br','h2','h3','strong','b','em','i','blockquote','ul','ol','li','a']

def clean_rich_text(value):
 return bleach.clean(value,tags=TAGS,attributes={'a':['href','title']},protocols=['http','https','mailto'],strip=True)

def publication_html(value):
 # Older publication settings were plain text. Preserve their line breaks and
 # literal characters when loading them into the editor and public HTML view.
 if not value:return ''
 if not re.search(r'</?(?:'+ '|'.join(TAGS)+r')\b',value,re.IGNORECASE):
  return '<p>'+escape(value).replace('\r\n','\n').replace('\r','\n').replace('\n','<br>')+'</p>'
 return clean_rich_text(value)
