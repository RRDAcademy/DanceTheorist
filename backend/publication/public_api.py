"""Read-only public endpoints. Cookies and admin sessions cannot broaden access."""
from functools import wraps
from django.http import Http404,HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions,serializers
from rest_framework.decorators import api_view,authentication_classes,permission_classes,throttle_classes
from rest_framework.exceptions import ValidationError,APIException
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from django.core.cache import caches
from django.db.models import Q,TextField,Value
from django.db.models.functions import Cast,Concat
from .models import Article,Category,Media,PublicationSettings,User,AppreciatedVideo
from .api import ArticleSerializer,CategorySerializer,MediaSerializer,SettingsSerializer
from .public_cache import cached_public,logger
from .storage import storage

class PublicThrottle(AnonRateThrottle):
 scope='public'
 @property
 def cache(self):return caches['default']
 def allow_request(self,request,view):
  try:return super().allow_request(request,view)
  except Exception:
   logger.exception('Public rate-limit storage unavailable')
   error=APIException('The journal is temporarily unavailable. Please try again.');error.status_code=503
   raise error from None

def public_read(view):
 @wraps(view)
 def response(request,*args,**kwargs):
  result=view(request,*args,**kwargs)
  # Public image URLs are versioned by media ID or author photo key. Let
  # browsers and the frontend CDN reuse successful image responses briefly;
  # keep JSON and error responses out of client/CDN caches.
  content_type=result.get('Content-Type','')
  if result.status_code==200 and content_type.startswith('image/'):
   result['Cache-Control']='public, max-age=3600, s-maxage=3600'
  else:
   result['Cache-Control']='no-store'
  result['X-Content-Type-Options']='nosniff'
  return result
 return api_view(['GET','HEAD'])(authentication_classes([])(permission_classes([permissions.AllowAny])(throttle_classes([PublicThrottle])(response))))

class ArticleSummarySerializer(ArticleSerializer):
 opening_text=serializers.SerializerMethodField()
 def get_opening_text(self,obj):
  from .story_preview import story_preview
  return story_preview(obj)
 class Meta(ArticleSerializer.Meta):
  fields=['id','title','slug','opening_text','category','category_name','category_slug','media','author_name','author_photo_url','published_at','published_date','published_time','display_timezone','updated_at']

def published():
 return Article.objects.filter(status='published').select_related('author','category').prefetch_related('media')

@public_read
def stories(request):
 # Only these validated filters affect the cache or query; arbitrary query
 # strings cannot select drafts or create unbounded cache-key variations.
 category=request.query_params.get('category','')
 tag=request.query_params.get('tag','')[:100]
 search=request.query_params.get('q','').strip()
 if len(category)>100:raise ValidationError('Category is too long.')
 if len(search)>100:raise ValidationError('Search text must be 100 characters or fewer.')
 def load():
  queryset=published().defer('references')
  if category:queryset=queryset.filter(category__slug=category)
  if tag:
   queryset=queryset.filter(Q(tags__icontains=tag)|Q(body__icontains='#'+tag))
  if search:
   queryset=queryset.annotate(searchable_tags=Cast('tags',output_field=TextField()),full_author_name=Concat('author__first_name',Value(' '),'author__middle_name',Value(' '),'author__last_name',output_field=TextField())).filter(
    Q(title__icontains=search)|Q(body__icontains=search)|Q(category__name__icontains=search)|
    Q(author__username__icontains=search)|Q(author__first_name__icontains=search)|
    Q(author__middle_name__icontains=search)|Q(author__last_name__icontains=search)|
    Q(full_author_name__icontains=search)|Q(searchable_tags__icontains=search)
   )
  return ArticleSummarySerializer(queryset,many=True).data
 return Response(cached_public('stories:'+category+':tag:'+tag+':q:'+search,load,tags=('stories:list',)))

@public_read
def article(request,pk):
 return Response(cached_public(f'article:{pk}',lambda:ArticleSerializer(get_object_or_404(published(),pk=pk)).data,tags=(f'story:{pk}',)))

@public_read
def story(request,slug):
 if len(slug)>250:raise Http404
 return Response(cached_public('slug:'+slug,lambda:ArticleSerializer(get_object_or_404(published(),slug=slug)).data,tags=('story-slugs',)))

@public_read
def categories(request):
 return Response(cached_public('categories',lambda:CategorySerializer(Category.objects.all(),many=True).data,tags=('categories:list',)))

class AppreciatedVideoPublicSerializer(serializers.ModelSerializer):
 class Meta:model=AppreciatedVideo;fields=['id','youtube_id','note','created_at']

@public_read
def appreciated_videos(request):
 return Response(cached_public('appreciated-videos',lambda:AppreciatedVideoPublicSerializer(AppreciatedVideo.objects.filter(status='published'),many=True).data,tags=('appreciated-videos',)))

@public_read
def settings(request):
 def load():
  value=PublicationSettings.objects.filter(pk=1).first()
  if not value:return {'about':'','contact_email':''}
  serializer=SettingsSerializer(value);data=serializer.data
  import re
  ids={int(pk) for pk in re.findall(r'data-media-id=["\']([0-9]+)["\']',data['about'])}
  data['media']=MediaSerializer(value.media.filter(pk__in=ids,content_type__startswith='image/'),many=True).data
  return data
 return Response(cached_public('settings',load,tags=('publication',)))

@public_read
def media(request,pk):
 def load():
  item=get_object_or_404(Media.objects.select_related('article','publication'),pk=pk)
  from .images import is_public_media
  if not is_public_media(item):raise Http404
  return {'data':storage(item.provider).get(item.key),'type':item.content_type,'key':item.key}
 try:value=cached_public(f'media:{pk}',load,tags=(f'media:{pk}',))
 except OSError:return Response({'detail':'Media temporarily unavailable.'},status=503)
 response=HttpResponse(value['data'],content_type=value['type'])
 response['Content-Disposition']='inline'
 response['Content-Security-Policy']="default-src 'none'; sandbox"
 return response

@public_read
def media_share_image(request,pk):
 def load():
  item=get_object_or_404(Media.objects.select_related('article'),pk=pk,article__status='published',content_type__startswith='image/')
  from .images import make_share_image
  return make_share_image(storage(item.provider).get(item.key))
 try:value=cached_public(f'media-share:{pk}',load,tags=(f'media:{pk}',))
 except OSError:return Response({'detail':'Share image temporarily unavailable.'},status=503)
 response=HttpResponse(value,content_type='image/jpeg')
 response['Content-Disposition']='inline'
 response['Content-Security-Policy']="default-src 'none'; sandbox"
 return response

@public_read
def author_photo(request,pk):
 def load():
  user=User.objects.filter(pk=pk,is_active=True,article__status='published').first()
  if not user or not user.photo_key:raise Http404
  return storage(user.photo_provider).get(user.photo_key)
 try:value=cached_public(f'author-photo:{pk}',load,tags=(f'author:{pk}',))
 except OSError:return Response({'detail':'Photo temporarily unavailable.'},status=503)
 return HttpResponse(value,content_type='image/jpeg')
