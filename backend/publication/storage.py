"""Storage keys remain independent of provider URLs."""
import os
import json
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import quote
from django.conf import settings
class LocalStorage:
 def path(self,key):
  root=(settings.BASE_DIR/'media').resolve()
  path=(root/key).resolve()
  if not path.is_relative_to(root) or path==root:raise ValueError('Invalid storage key')
  return path
 def put(self,key,data,content_type):
  path=self.path(key);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
 def get(self,key):return self.path(key).read_bytes()
 def delete_many(self,keys):
  for key in keys:self.path(key).unlink(missing_ok=True)
class SupabaseStorage:
 def request(self,key,method='GET',data=None,content_type='application/octet-stream'):
  secret=os.environ['SUPABASE_SECRET_KEY']
  url=(os.getenv('SUPABASE_URL') or os.environ['NEXT_PUBLIC_SUPABASE_URL']).rstrip('/')+'/storage/v1/object/'+quote(os.environ.get('STORAGE_BUCKET','articles'),safe='')+('/'+quote(key,safe='/') if key else '')
  headers={'apikey':secret,'Content-Type':content_type}
  if not secret.startswith('sb_secret_'):headers['Authorization']='Bearer '+secret
  request=Request(url,data=data,method=method,headers=headers)
  with urlopen(request,timeout=20) as response:return response.read()
 def put(self,key,data,content_type):self.request(key,'POST',data,content_type)
 def get(self,key):return self.request(key)
 def delete_many(self,keys):self.request('','DELETE',json.dumps({'prefixes':keys}).encode(),'application/json')
def storage(provider=None):
 provider=provider or settings.STORAGE_BACKEND
 if provider=='local':return LocalStorage()
 if provider=='supabase':return SupabaseStorage()
 raise ValueError('Unknown storage provider')
