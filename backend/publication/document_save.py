"""Save a document and its staged files together, compensating storage on failure."""
import json
import logging
import re
import uuid
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import APIException
from .models import Article,Media,PublicationSettings
from .story_preview import plain_text
from .storage import storage
from .images import clean_image

PENDING_FIGURE=re.compile(r'<figure\b[^>]*\bdata-upload-id=["\']([a-zA-Z0-9-]+)["\'][^>]*>.*?</figure>',re.S|re.I)

def require_text(body,has_attachments):
 if has_attachments and not plain_text(body):
  raise serializers.ValidationError({'body':'Add body text before saving images or attachments. Captions and the title do not count.'})

def save_document(request,publication=False):
 from .api import ArticleSerializer,SettingsSerializer,MediaSerializer
 try:payload=json.loads(request.data.get('payload','{}'))
 except (ValueError,TypeError):raise serializers.ValidationError('Invalid document data.')
 if not isinstance(payload,dict):raise serializers.ValidationError('Invalid document data.')
 field='about' if publication else 'body'
 body=payload.get(field,'')
 if not isinstance(body,str):raise serializers.ValidationError('Document text must be a string.')
 matches=list(PENDING_FIGURE.finditer(body))
 active={match.group(1) for match in matches}
 image_files={key[6:]:file for key,file in request.FILES.items() if key.startswith('image:')}
 pdf_files=[file for key,file in request.FILES.items() if key.startswith('pdf:')]
 if set(image_files)!=active:raise serializers.ValidationError('A local image is missing. Reattach the image before saving.')
 if len(request.FILES)!=len(image_files)+len(pdf_files):raise serializers.ValidationError('Unrecognised attachment.')
 if publication and pdf_files:raise serializers.ValidationError('Publication supports image attachments.')
 if len(body.encode())+sum(file.size for file in request.FILES.values())>4_000_000:raise serializers.ValidationError('The document and its new attachments must total less than 4 MB. Choose smaller files.')
 require_text(body,bool(request.FILES) or bool(re.search(r'<img\b',body,re.I)))
 prepared=[]
 for key,file in request.FILES.items():
  if key.startswith('image:'):
   content=clean_image(file);kind='image/webp';extension='webp'
  else:
   content=file.read()
   if not content.startswith(b'%PDF-'):raise serializers.ValidationError('Choose a valid PDF attachment.')
   kind='application/pdf';extension='pdf'
  prepared.append((key,file.name[:250],content,kind,uuid.uuid4().hex+'.'+extension))
 uploaded=[]
 try:
  with transaction.atomic():
   if publication:instance,_=PublicationSettings.objects.select_for_update().get_or_create(pk=1)
   else:
    pk=payload.get('id')
    try:instance=Article.objects.select_for_update().get(pk=pk) if pk else None
    except (Article.DoesNotExist,ValueError,TypeError):raise serializers.ValidationError('Article not found.')
   saved_pdfs=bool(instance and not publication and instance.media.filter(content_type='application/pdf').exists())
   require_text(body,bool(prepared) or bool(re.search(r'<img\b',body,re.I)) or saved_pdfs)
   initial={**payload,field:PENDING_FIGURE.sub('',body)}
   serializer=(SettingsSerializer if publication else ArticleSerializer)(instance,data=initial,partial=bool(instance))
   serializer.is_valid(raise_exception=True)
   if publication:instance=serializer.save()
   elif instance:
    published=instance.published_at
    if payload.get('status')=='published' and not published:published=timezone.now()
    instance=serializer.save(published_at=published)
   else:instance=serializer.save(author=request.user,published_at=timezone.now() if payload.get('status')=='published' else None)
   resolved={}
   for key,name,content,kind,object_key in prepared:
    provider=settings.STORAGE_BACKEND
    uploaded.append((provider,object_key))
    try:storage(provider).put(object_key,content,kind)
    except Exception:raise APIException('Attachments could not be uploaded. Your document was not saved.') from None
    item=Media.objects.create(**({'publication':instance} if publication else {'article':instance}),provider=provider,key=object_key,name=name,content_type=kind)
    if key.startswith('image:'):resolved[key[6:]]=item
   def replace(match):
    item=resolved[match.group(1)]
    html=re.sub(r'\sdata-upload-id=["\'][^"\']*["\']','',match.group(0),flags=re.I)
    html=re.sub(r'\sdata-media-id=["\'][^"\']*["\']','',html,flags=re.I)
    html=html.replace('<figure','<figure data-media-id="'+str(item.pk)+'"',1)
    return re.sub(r'(<img\b[^>]*\bsrc=)["\'][^"\']*["\']',lambda m:m.group(1)+'"/api/media/'+str(item.pk)+'/"',html,count=1,flags=re.I)
   final_body=PENDING_FIGURE.sub(replace,body)
   final=(SettingsSerializer if publication else ArticleSerializer)(instance,data={field:final_body},partial=True)
   final.is_valid(raise_exception=True);instance=final.save()
   cover=payload.get('cover_id')
   if cover is not None and not publication:
    item=resolved.get(str(cover))
    if not item:
     try:item=instance.media.get(pk=int(cover),content_type__startswith='image/')
     except (ValueError,TypeError,Media.DoesNotExist):raise serializers.ValidationError('Choose an image from this article as its cover.')
    instance.media.filter(is_cover=True).update(is_cover=False)
    item.is_cover=True;item.save(update_fields=['is_cover'])
   document=(SettingsSerializer if publication else ArticleSerializer)(instance).data
   return {'document':document,'images':{key:MediaSerializer(item).data for key,item in resolved.items()}}
 except Exception:
  for provider in {provider for provider,_key in uploaded}:
   try:storage(provider).delete_many([key for source,key in uploaded if source==provider])
   except Exception:logging.getLogger(__name__).exception('Failed to clean up attachments after a failed document save')
  raise
