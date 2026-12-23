import re
from urllib.parse import urlparse,parse_qs

VIDEO_ID=re.compile(r'^[A-Za-z0-9_-]{11}$')
YOUTUBE_HOSTS={'youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtu.be','youtube-nocookie.com','www.youtube-nocookie.com'}

def extract_youtube_id(value):
 if not isinstance(value,str):return None
 value=value.strip()
 if VIDEO_ID.fullmatch(value):return value
 if len(value)>2048:return None
 try:
  url=urlparse(value)
  port=url.port
 except ValueError:return None
 if url.scheme not in {'http','https'} or url.username or url.password or port:return None
 host=(url.hostname or '').lower()
 if host not in YOUTUBE_HOSTS:return None
 parts=[part for part in url.path.split('/') if part]
 if host in {'youtu.be','www.youtu.be'}:
  candidate=parts[0] if len(parts)==1 else ''
 elif url.path=='/watch':
  candidate=parse_qs(url.query).get('v',[''])[0]
 elif len(parts)==2 and parts[0] in {'embed','shorts','live'}:
  candidate=parts[1]
 else:candidate=''
 return candidate if VIDEO_ID.fullmatch(candidate) else None
