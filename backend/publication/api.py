from .rich_text import clean_rich_text,publication_html
from django.contrib.auth import authenticate,login,logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.middleware.csrf import get_token
from django.http import JsonResponse
from django.utils import timezone
from zoneinfo import ZoneInfo
from django.views.decorators.http import require_POST
from rest_framework import serializers,viewsets,permissions
from rest_framework.decorators import api_view,permission_classes,throttle_classes
from rest_framework.response import Response
from rest_framework.exceptions import APIException
from rest_framework.throttling import AnonRateThrottle,UserRateThrottle
from .security import ActiveEditor,UploadThrottle
from .models import User,Category,Article,PublicationSettings,Media,AppreciatedVideo
class PasswordThrottle(UserRateThrottle): scope='password'
def csrf(request): return JsonResponse({'csrfToken':get_token(request)})
# Plain Django views retain CSRF validation, including anonymous login.
@require_POST
def sign_in(request):
 import json
 from django.core.cache import cache
 try:data=json.loads(request.body)
 except ValueError:return JsonResponse({'detail':'Invalid JSON'},status=400)
 if not isinstance(data,dict):return JsonResponse({'detail':'Invalid JSON object'},status=400)
 from .turnstile import verify_turnstile
 if not verify_turnstile(request,data.get('turnstile_token'),'admin_login'):return JsonResponse({'detail':'Complete the security verification and try again.'},status=400)
 username=data.get('username');password=data.get('password')
 if not isinstance(username,str) or not isinstance(password,str) or len(username)>254 or len(password)>4096:return JsonResponse({'detail':'Enter a valid username or email address and password.'},status=400)
 from hashlib import sha256
 address=request.META.get('REMOTE_ADDR','unknown')
 identity=sha256(username.casefold().encode()).hexdigest()
 # A proxy's shared IP must not put every administrator in one small bucket.
 for key,limit in [('login-ip:'+address,100),('login-user:'+address+':'+identity,10)]:
  try:
   cache.add(key,0,600)
   try:attempts=cache.incr(key)
   except ValueError:
    cache.set(key,1,600);attempts=1
  except Exception:return JsonResponse({'detail':'Sign-in is temporarily unavailable. Please try again.'},status=503)
  if attempts>limit:return JsonResponse({'detail':'Too many attempts. Try again later.'},status=429)
 user=User.objects.filter(username__iexact=username).first()
 if user is None:
  email_matches=list(User.objects.filter(email__iexact=username).order_by('pk')[:2])
  if len(email_matches)==1:user=email_matches[0]
 if user is not None:user=authenticate(request,username=user.username,password=password)
 if user is None:return JsonResponse({'detail':'Invalid credentials'},status=400)
 login(request,user)
 zone=ZoneInfo('Africa/Johannesburg')
 local_today=timezone.localtime(timezone.now(),zone).date()
 request.session['admin_login_date']=local_today.isoformat()
 return JsonResponse({'username':user.username,'role':user.role})
@require_POST
def sign_out(request):
 logout(request)
 return JsonResponse({'ok':True})
@api_view(['GET'])
def me(request):
 from .profiles import ProfileSerializer
 return Response(ProfileSerializer(request.user).data)
class CategorySerializer(serializers.ModelSerializer):
 class Meta:model=Category;fields=['id','name','slug']
class MediaSerializer(serializers.ModelSerializer):
 url=serializers.SerializerMethodField()
 def get_url(self,obj):return '/api/media/'+str(obj.pk)+'/'
 class Meta:model=Media;fields=['id','url','preview','name','content_type','alt','caption','credit','is_cover']
class ArticleSerializer(serializers.ModelSerializer):
 media=serializers.SerializerMethodField()
 def get_media(self,obj):
  if 'media' in getattr(obj,'_prefetched_objects_cache',{}):
   images=[item for item in obj.media.all() if item.content_type.startswith('image/')]
  else:images=obj.media.filter(content_type__startswith='image/')
  return MediaSerializer(images,many=True).data
 author_name=serializers.CharField(source='author.get_full_name',read_only=True)
 author_photo_url=serializers.CharField(source='author.photo_url',read_only=True)
 author_photo_preview=serializers.CharField(source='author.photo_preview',read_only=True)
 published_date=serializers.SerializerMethodField()
 published_time=serializers.SerializerMethodField()
 display_timezone=serializers.SerializerMethodField()
 def get_published_date(self,obj):return timezone.localtime(obj.published_at,ZoneInfo('Africa/Johannesburg')).strftime('%d/%m/%Y') if obj.published_at else None
 def get_published_time(self,obj):return timezone.localtime(obj.published_at,ZoneInfo('Africa/Johannesburg')).strftime('%H:%M') if obj.published_at else None
 def get_display_timezone(self,obj):return 'Africa/Johannesburg'
 category_name=serializers.CharField(source='category.name',read_only=True)
 category_slug=serializers.CharField(source='category.slug',read_only=True)
 class Meta:
  model=Article
  fields=['media','id','title','slug','body','references','category','category_name','category_slug','tags','status','author_name','author_photo_url','author_photo_preview','published_at','published_date','published_time','display_timezone','created_at','updated_at']
  read_only_fields=['slug','published_at','created_at','updated_at']
  extra_kwargs={'status':{'required':True}}
 def create(self,validated_data):
  from django.utils.text import slugify
  from uuid import uuid4
  # 69 title characters, a hyphen, and a unique 10-character suffix.
  base=slugify(validated_data['title'])[:69].rstrip('-') or 'story'
  validated_data['slug']=base+'-'+uuid4().hex[:10]
  return super().create(validated_data)
 def to_representation(self,instance):
  data=super().to_representation(instance)
  if 'body' in data:data['body']=clean_rich_text(data['body'])
  return data
 def validate_body(self,value):
  if len(value)>200000:raise serializers.ValidationError('Article body must be under 200,000 characters.')
  import re
  if re.search(r'<img\b[^>]*src=[\"\'](?:blob:|data:)',value,re.I):raise serializers.ValidationError('Save the document together with its attached images.')
  ids={int(pk) for pk in re.findall(r'/api/(?:public/)?media/([0-9]+)/',value)}
  if ids:
   valid=set(Media.objects.filter(article=self.instance,pk__in=ids,content_type__startswith='image/').values_list('pk',flat=True)) if self.instance else set()
   if ids-valid:raise serializers.ValidationError('Choose images uploaded to this article.')
  return clean_rich_text(value)
 def validate(self,data):
  import re
  from .document_save import require_text
  body=data.get('body',self.instance.body if self.instance else '')
  require_text(body,'<img' in body.lower())
  if 'body' in data:
   from .story_preview import plain_text
   data['tags']=list(dict.fromkeys(match.group(1) for match in re.finditer(r'(?<![\w/])#([\w]+)',plain_text(body))))[:50]
  return data
 def validate_tags(self,value):
  if not isinstance(value,list) or len(value)>50 or any(not isinstance(t,str) or len(t)>100 for t in value):raise serializers.ValidationError('Use a list of tag names.')
  return value
class ArticleViewSet(viewsets.ModelViewSet):
 lookup_value_regex='[1-9][0-9]*'
 serializer_class=ArticleSerializer
 def get_permissions(self):return [permissions.AllowAny()] if self.action in ['list','retrieve'] and not self.request.user.is_authenticated else [ActiveEditor()]
 def get_queryset(self):
  qs=Article.objects.select_related('author','category').prefetch_related('media')
  if not self.request.user.is_authenticated or self.request.query_params.get('published')=='1':qs=qs.filter(status='published')
  if q:=self.request.query_params.get('q'):qs=qs.filter(Q(title__icontains=q)|Q(body__icontains=q))
  if c:=self.request.query_params.get('category'):qs=qs.filter(category__slug=c)
  return qs
 def perform_create(self,serializer):serializer.save(author=self.request.user,published_at=timezone.now() if serializer.validated_data.get('status')=='published' else None)
 def perform_update(self,serializer):
  published=serializer.instance.published_at
  if serializer.validated_data.get('status')=='published' and not published:published=timezone.now()
  serializer.save(published_at=published)
 def perform_destroy(self,instance):
  from .storage import storage
  # Files are removed first so failed storage requests retain a retryable article.
  with transaction.atomic():
   article=Article.objects.select_for_update().get(pk=instance.pk)
   grouped={}
   for media in article.media.all():grouped.setdefault(media.provider,[]).append(media.key)
   try:
    for provider,keys in grouped.items():storage(provider).delete_many(keys)
   except Exception:
    error=APIException('Some files could not be deleted. The article was kept. Please retry deletion.');error.status_code=503;raise error from None
   article.delete()
class CategoryViewSet(viewsets.ModelViewSet):
 queryset=Category.objects.all();serializer_class=CategorySerializer
 def get_permissions(self):return [permissions.AllowAny()] if self.action in ['list','retrieve'] else [ActiveEditor()]

class AppreciatedVideoSerializer(serializers.ModelSerializer):
 youtube_url=serializers.CharField(write_only=True,required=False,allow_blank=False,max_length=2048)
 youtube_id=serializers.CharField(read_only=True)
 class Meta:model=AppreciatedVideo;fields=['id','youtube_id','youtube_url','note','status','created_at','updated_at'];read_only_fields=['id','youtube_id','created_at','updated_at'];extra_kwargs={'status':{'required':True}}
 def validate(self,data):
  from .youtube import extract_youtube_id
  source=data.pop('youtube_url',None)
  if source is not None:
   video_id=extract_youtube_id(source)
   if not video_id:raise serializers.ValidationError({'youtube_url':'Enter a valid YouTube video link or video ID.'})
   data['youtube_id']=video_id
  elif not self.instance:raise serializers.ValidationError({'youtube_url':'Enter a YouTube video link.'})
  if 'note' in data:
   data['note']=data['note'].strip()
   if not data['note']:raise serializers.ValidationError({'note':'Add a short note.'})
  elif not self.instance:raise serializers.ValidationError({'note':'Add a short note.'})
  return data

class AppreciatedVideoViewSet(viewsets.ModelViewSet):
 queryset=AppreciatedVideo.objects.all();serializer_class=AppreciatedVideoSerializer;permission_classes=[ActiveEditor];http_method_names=['get','post','patch','delete','head','options']
 def perform_create(self,serializer):
  serializer.save()
  from .public_cache import invalidate_public
  invalidate_public(('appreciated-videos',))
 def perform_update(self,serializer):
  serializer.save()
  from .public_cache import invalidate_public
  invalidate_public(('appreciated-videos',))
 def perform_destroy(self,instance):
  instance.delete()
  from .public_cache import invalidate_public
  invalidate_public(('appreciated-videos',))

class OwnerOnly(permissions.BasePermission):
 def has_permission(self,request,view):return request.user.is_authenticated and request.user.is_active and request.user.role=='owner'
class UserSerializer(serializers.ModelSerializer):
 photo_url=serializers.CharField(read_only=True)
 photo_preview=serializers.CharField(read_only=True)
 class Meta:model=User;fields=['id','username','first_name','last_name','role','is_active','photo_url','photo_preview']
 def validate(self,data):
  if self.instance and self.instance.role=='owner' and (data.get('role','owner')!='owner' or not data.get('is_active',True)):
   if not User.objects.filter(role='owner',is_active=True).exclude(pk=self.instance.pk).exists():raise serializers.ValidationError('Cannot remove the last active owner.')
  return data
 def update(self,instance,data):
  for key,value in data.items():setattr(instance,key,value)
  instance.save();return instance
class UserViewSet(viewsets.ModelViewSet):
 queryset=User.objects.all();serializer_class=UserSerializer;permission_classes=[OwnerOnly]
 def update(self,request,*args,**kwargs):
  with transaction.atomic():
   list(User.objects.select_for_update().filter(role='owner').values_list('id',flat=True))
   return super().update(request,*args,**kwargs)
 http_method_names=['get','patch','head','options']
class SettingsSerializer(serializers.ModelSerializer):
 media=serializers.SerializerMethodField()
 def get_media(self,obj):return MediaSerializer(obj.media.filter(content_type__startswith='image/'),many=True).data if obj.pk else []
 class Meta:model=PublicationSettings;fields=['about','contact_email','media']
 def validate_about(self,value):
  import re
  if re.search(r'<img\b[^>]*src=[\"\'](?:blob:|data:)',value,re.I):raise serializers.ValidationError('Save the document together with its attached images.')
  ids={int(pk) for pk in re.findall(r'/api/(?:public/)?media/([0-9]+)/',value)}
  valid=set(Media.objects.filter(publication=self.instance,pk__in=ids,content_type__startswith='image/').values_list('pk',flat=True)) if self.instance and self.instance.pk else set()
  if ids-valid:raise serializers.ValidationError('Choose images uploaded to Publication.')
  from .document_save import require_text
  require_text(value,'<img' in value.lower())
  return publication_html(value)
 def to_representation(self,instance):
  data=super().to_representation(instance)
  data['about']=publication_html(data['about'])
  return data
@api_view(['GET','PATCH'])
@permission_classes([permissions.AllowAny])
def settings(request):
 if request.method=='PATCH' and not ActiveEditor().has_permission(request,None):return Response(status=403)
 obj,_=PublicationSettings.objects.get_or_create(pk=1)
 if request.method=='PATCH':
  s=SettingsSerializer(obj,data=request.data,partial=True);s.is_valid(raise_exception=True);s.save()
 serializer=SettingsSerializer(obj)
 if not request.user.is_authenticated:serializer.fields.pop('media',None)
 return Response(serializer.data)

@api_view(['POST'])
@throttle_classes([UploadThrottle])
def upload(request):
 import uuid
 from django.conf import settings as config
 from .storage import storage
 f=request.FILES.get('file')
 if not f or f.size>4_000_000:return Response({'detail':'Choose a file under 4 MB.'},status=400)
 data=f.read()
 from .images import clean_image,make_placeholder
 import io
 try:
  data=clean_image(io.BytesIO(data));preview=make_placeholder(data)
 except Exception:return Response({'detail':'Choose a valid image file.'},status=400)
 kind='image/webp';ext='webp'
 publication=None;article=None
 if request.data.get('publication')=='true':
  if request.data.get('article'):return Response({'detail':'Choose one upload destination.'},status=400)
  if not kind.startswith('image/'):return Response({'detail':'Choose an image for Publication.'},status=400)
  publication,_=PublicationSettings.objects.get_or_create(pk=1)
 else:
  try:article=Article.objects.get(pk=request.data.get('article'))
  except (Article.DoesNotExist,ValueError,TypeError):return Response({'detail':'Save the article before uploading.'},status=400)
 from .document_save import require_text
 require_text(publication.about if publication else article.body,True)
 is_cover=bool(article) and request.data.get('is_cover')=='true'
 if is_cover and not kind.startswith('image/'):return Response({'detail':'Choose an image for the article cover.'},status=400)
 key=str(uuid.uuid4())+'.'+ext
 try:storage().put(key,data,kind)
 except Exception:return Response({'detail':'Storage unavailable. Check backend configuration.'},status=503)
 with transaction.atomic():
  if article:Article.objects.select_for_update().get(pk=article.pk)
  else:PublicationSettings.objects.select_for_update().get(pk=publication.pk)
  if is_cover:Media.objects.filter(article=article,is_cover=True).update(is_cover=False)
  item=Media.objects.create(article=article,publication=publication,provider=config.STORAGE_BACKEND,key=key,name=f.name[:250],content_type=kind,preview=preview,alt=request.data.get('alt','')[:300],caption=request.data.get('caption','')[:500],credit=request.data.get('credit','')[:300],is_cover=is_cover)
 return Response(MediaSerializer(item).data,status=201)
@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def media_file(request,pk):
 from django.http import HttpResponse
 from .storage import storage
 try:item=Media.objects.select_related('article','publication').get(pk=pk,content_type__startswith='image/')
 except Media.DoesNotExist:return Response(status=404)
 from .images import is_public_media
 if not request.user.is_authenticated and not is_public_media(item):return Response(status=404)
 try:data=storage(item.provider).get(item.key)
 except Exception:return Response(status=503)
 response=HttpResponse(data,content_type=item.content_type)
 response['Content-Disposition']='inline; filename="'+item.key+'"'
 response['Cache-Control']='private, no-store'
 return response

@api_view(['POST'])
@throttle_classes([PasswordThrottle])
def change_password(request):
 from django.contrib.auth import update_session_auth_hash
 if not isinstance(request.data.get('current_password'),str) or not isinstance(request.data.get('new_password'),str):return Response({'detail':'Enter your current and new passwords.'},status=400)
 if not request.user.check_password(request.data.get('current_password','')):return Response({'detail':'Current password is incorrect.'},status=400)
 password=request.data.get('new_password','')
 if len(password)>4096 or len(request.data['current_password'])>4096:return Response({'detail':'Password is too long.'},status=400)
 try:validate_password(password,request.user)
 except ValidationError as e:return Response({'detail':e.messages},status=400)
 request.user.set_password(password);request.user.save();update_session_auth_hash(request,request.user)
 return Response({'ok':True})

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def article_by_slug(request,slug):
 try:article=Article.objects.select_related('category','author').prefetch_related('media').get(slug=slug,status='published')
 except Article.DoesNotExist:return Response(status=404)
 return Response(ArticleSerializer(article).data)

@api_view(['POST'])
@permission_classes([ActiveEditor])
def set_cover(request,pk):
 try:item=Media.objects.get(pk=pk,article__isnull=False,content_type__startswith='image/')
 except Media.DoesNotExist:return Response({'detail':'Image not found.'},status=404)
 with transaction.atomic():
  Article.objects.select_for_update().get(pk=item.article_id)
  Media.objects.filter(article_id=item.article_id,is_cover=True).update(is_cover=False)
  item.is_cover=True;item.save(update_fields=['is_cover'])
 return Response(MediaSerializer(item).data)

@api_view(['POST'])
@permission_classes([ActiveEditor])
@throttle_classes([UploadThrottle])
def save_story(request):
 from .document_save import save_document
 return Response(save_document(request))

@api_view(['POST'])
@permission_classes([ActiveEditor])
@throttle_classes([UploadThrottle])
def save_publication(request):
 from .document_save import save_document
 return Response(save_document(request,publication=True))
