"""Vercel's public-content cache only; never used for security counters."""
import base64
import json
import uuid
from django.conf import settings
from vercel.cache import RuntimeCache

# Leave space below Vercel's 2 MB item limit for envelope/transport overhead.
MAX_ITEM_BYTES=1_900_000

class VercelPublicCache:
 def __init__(self):
  self.namespace=settings.PUBLIC_CACHE_NAMESPACE
  self.tag=self.namespace+':published'
  # Do not silently substitute process-local memory in a serverless worker.
  self.client=RuntimeCache(namespace=self.namespace,strict=True)

 def generation(self):
  value=self.client.get('generation')
  if value is None:
   value=uuid.uuid4().hex
   self.client.set('generation',value,{
    'ttl':max(300,settings.PUBLIC_CACHE_SECONDS*2),'tags':[self.tag],
   })
  return value

 def get(self,key):
  envelope=self.client.get(key)
  if envelope is None:return None
  if not isinstance(envelope,dict) or envelope.get('format')!=1:
   return None
  value=envelope['value']
  if envelope['kind']=='bytes':return base64.b64decode(value,validate=True)
  if envelope['kind']=='media':return {**value,'data':base64.b64decode(value['data'],validate=True)}
  if envelope['kind']=='json':return value
  return None

 def set(self,key,value):
  kind='json'
  if isinstance(value,bytes):
   kind='bytes';value=base64.b64encode(value).decode('ascii')
  elif isinstance(value,dict) and isinstance(value.get('data'),bytes):
   kind='media';value={**value,'data':base64.b64encode(value['data']).decode('ascii')}
  envelope={'format':1,'kind':kind,'value':value}
  if len(json.dumps(envelope).encode('utf-8'))>MAX_ITEM_BYTES:return
  self.client.set(key,envelope,{'ttl':settings.PUBLIC_CACHE_SECONDS,'tags':[self.tag]})

 def invalidate(self):
  # Purge both the generation marker and content globally. A miss that began
  # before a purge can only write an obsolete generation, never resurrect it.
  self.client.expire_tag(self.tag)
