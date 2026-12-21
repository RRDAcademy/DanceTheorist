import bleach
from django.contrib.auth import authenticate,login,logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.middleware.csrf import get_token
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_POST
from rest_framework import serializers,viewsets,permissions
from rest_framework.decorators import api_view,permission_classes,throttle_classes
from rest_framework.response import Response
from rest_framework.exceptions import APIException
from rest_framework.throttling import AnonRateThrottle
from .models import User,Category,Article,PublicationSettings,Media
class LoginThrottle(AnonRateThrottle): scope='login'
def csrf(request): return JsonResponse({'csrfToken':get_token(request)})
# Plain Django views retain CSRF validation, including anonymous login.
@require_POST
def sign_in(request):
 import json
 from django.core.cache import cache
 key='login:'+request.META.get('REMOTE_ADDR','unknown')
 attempts=cache.get(key,0)
 if attempts>=10:return JsonResponse({'detail':'Too many attempts. Try again later.'},status=429)
 cache.set(key,attempts+1,600)
 try:data=json.loads(request.body)
 except ValueError:return JsonResponse({'detail':'Invalid JSON'},status=400)
 if not isinstance(data,dict):return JsonResponse({'detail':'Invalid JSON object'},status=400)
 user=authenticate(request,username=data.get('username'),password=data.get('password'))
 if user is None:return JsonResponse({'detail':'Invalid credentials'},status=400)
 login(request,user)
 return JsonResponse({'username':user.username,'role':user.role})
@require_POST
def sign_out(request):
 logout(request)
 return JsonResponse({'ok':True})
@api_view(['GET'])
def me(request):return Response({'username':request.user.username,'role':request.user.role})
class CategorySerializer(serializers.ModelSerializer):
 class Meta:model=Category;fields=['id','name','slug']
class MediaSerializer(serializers.ModelSerializer):
 url=serializers.SerializerMethodField()
 def get_url(self,obj):return '/api/media/'+str(obj.pk)+'/'
 class Meta:model=Media;fields=['id','url','name','content_type','alt','caption','credit','is_cover']
class ArticleSerializer(serializers.ModelSerializer):
 media=MediaSerializer(many=True,read_only=True)
 author_name=serializers.CharField(source='author.get_full_name',read_only=True)
 category_name=serializers.CharField(source='category.name',read_only=True)
 category_slug=serializers.CharField(source='category.slug',read_only=True)
 class Meta:
  model=Article
  fields=['media','id','title','slug','excerpt','body','blocks','references','category','category_name','category_slug','tags','weekly_column','status','author_name','published_at','updated_at']
  read_only_fields=['published_at','updated_at']
 def validate_body(self,value):return bleach.clean(value,tags=['p','br','h2','h3','strong','em','blockquote','ul','ol','li','a'],attributes={'a':['href','title']},strip=True)
 def validate_blocks(self,value):
  if not isinstance(value,list) or len(value)>100:raise serializers.ValidationError('Use up to 100 content blocks.')
  cleaned=[]
  for block in value:
   if not isinstance(block,dict) or block.get('type') not in ['text','image','split','quote','highlight']:raise serializers.ValidationError('Invalid content block.')
   item={'type':block['type']}
   for field in ['text','heading']:
    if not isinstance(block.get(field,''),str):raise serializers.ValidationError('Block text must be a string.')
    item[field]=block.get(field,'')[:50000]
   item['text']=self.validate_body(item['text']) if block['type'] in ['text','split','highlight'] else item['text']
   media_id=block.get('media_id')
   if media_id is not None:
    if type(media_id) is not int:raise serializers.ValidationError('Invalid image selection.')
    if not self.instance or not Media.objects.filter(pk=media_id,article=self.instance,content_type__startswith='image/').exists():raise serializers.ValidationError('Choose an image uploaded to this article.')
   item['media_id']=media_id
   item['side']='left' if block.get('side')=='left' else 'right'
   cleaned.append(item)
  return cleaned
 def validate_tags(self,value):
  if not isinstance(value,list) or any(not isinstance(t,str) for t in value):raise serializers.ValidationError('Use a list of tag names.')
  return value
class ArticleViewSet(viewsets.ModelViewSet):
 serializer_class=ArticleSerializer
 def finalize_response(self,request,response,*args,**kwargs):
  response=super().finalize_response(request,response,*args,**kwargs)
  response['Cache-Control']='no-store'
  return response
 def get_permissions(self):return [permissions.AllowAny()] if self.action in ['list','retrieve'] and not self.request.user.is_authenticated else [permissions.IsAuthenticated()]
 def get_queryset(self):
  qs=Article.objects.select_related('author','category')
  if not self.request.user.is_authenticated or self.request.query_params.get('published')=='1':qs=qs.filter(status='published')
  if q:=self.request.query_params.get('q'):qs=qs.filter(Q(title__icontains=q)|Q(excerpt__icontains=q)|Q(body__icontains=q))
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
 def get_permissions(self):return [permissions.AllowAny()] if self.action in ['list','retrieve'] else [permissions.IsAuthenticated()]
class OwnerOnly(permissions.BasePermission):
 def has_permission(self,request,view):return request.user.is_authenticated and request.user.role=='owner'
class UserSerializer(serializers.ModelSerializer):
 password=serializers.CharField(write_only=True,required=False)
 class Meta:model=User;fields=['id','username','first_name','last_name','role','is_active','password']
 def validate(self,data):
  if not self.instance and not data.get('password'):raise serializers.ValidationError({'password':'Required.'})
  if data.get('password'):
   try:validate_password(data['password'],self.instance or User(username=data.get('username','')))
   except ValidationError as e:raise serializers.ValidationError({'password':e.messages})
  if self.instance and self.instance.role=='owner' and (data.get('role','owner')!='owner' or not data.get('is_active',True)):
   if not User.objects.filter(role='owner',is_active=True).exclude(pk=self.instance.pk).exists():raise serializers.ValidationError('Cannot remove the last active owner.')
  return data
 def create(self,data):return User.objects.create_user(**data)
 def update(self,instance,data):
  password=data.pop('password',None)
  for key,value in data.items():setattr(instance,key,value)
  if password:instance.set_password(password)
  instance.save();return instance
class UserViewSet(viewsets.ModelViewSet):
 queryset=User.objects.all();serializer_class=UserSerializer;permission_classes=[OwnerOnly]
 def update(self,request,*args,**kwargs):
  with transaction.atomic():
   list(User.objects.select_for_update().filter(role='owner').values_list('id',flat=True))
   return super().update(request,*args,**kwargs)
 http_method_names=['get','post','patch','head','options']
class SettingsSerializer(serializers.ModelSerializer):
 class Meta:model=PublicationSettings;fields=['about','contact_email']
@api_view(['GET','PATCH'])
@permission_classes([permissions.AllowAny])
def settings(request):
 if request.method=='PATCH' and not request.user.is_authenticated:return Response(status=403)
 obj,_=PublicationSettings.objects.get_or_create(pk=1)
 if request.method=='PATCH':
  s=SettingsSerializer(obj,data=request.data,partial=True);s.is_valid(raise_exception=True);s.save()
 return Response(SettingsSerializer(obj).data)

@api_view(['POST'])
def upload(request):
 import uuid
 from django.conf import settings as config
 from .storage import storage
 f=request.FILES.get('file')
 if not f or f.size>4_000_000:return Response({'detail':'Choose a file under 4 MB.'},status=400)
 data=f.read()
 # Accept known binary formats only. SVG and HTML are intentionally unsupported.
 if data.startswith(b'\x89PNG\r\n\x1a\n'):kind='image/png';ext='png'
 elif data.startswith(b'\xff\xd8\xff'):kind='image/jpeg';ext='jpg'
 elif data.startswith(b'%PDF-'):kind='application/pdf';ext='pdf'
 elif data.startswith(b'RIFF') and data[8:12]==b'WEBP':kind='image/webp';ext='webp'
 else:return Response({'detail':'Choose a PNG, JPEG, WebP or PDF.'},status=400)
 try:article=Article.objects.get(pk=request.data.get('article'))
 except (Article.DoesNotExist,ValueError,TypeError):return Response({'detail':'Save the article before uploading.'},status=400)
 is_cover=request.data.get('is_cover')=='true'
 if is_cover and not kind.startswith('image/'):return Response({'detail':'Choose an image for the article cover.'},status=400)
 key=str(uuid.uuid4())+'.'+ext
 try:storage().put(key,data,kind)
 except Exception:return Response({'detail':'Storage unavailable. Check backend configuration.'},status=503)
 with transaction.atomic():
  Article.objects.select_for_update().get(pk=article.pk)
  if is_cover:Media.objects.filter(article=article,is_cover=True).update(is_cover=False)
  item=Media.objects.create(article=article,provider=config.STORAGE_BACKEND,key=key,name=f.name[:250],content_type=kind,alt=request.data.get('alt','')[:300],caption=request.data.get('caption','')[:500],credit=request.data.get('credit','')[:300],is_cover=request.data.get('is_cover')=='true')
 return Response(MediaSerializer(item).data,status=201)
@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def media_file(request,pk):
 from django.http import HttpResponse
 from .storage import storage
 try:item=Media.objects.select_related('article').get(pk=pk)
 except Media.DoesNotExist:return Response(status=404)
 if item.article.status!='published' and not request.user.is_authenticated:return Response(status=404)
 try:data=storage(item.provider).get(item.key)
 except Exception:return Response(status=503)
 response=HttpResponse(data,content_type=item.content_type)
 response['Content-Disposition']=('attachment' if item.content_type=='application/pdf' else 'inline')+'; filename="'+item.key+'"'
 response['Cache-Control']='private, no-store'
 return response

@api_view(['POST'])
def change_password(request):
 from django.contrib.auth import update_session_auth_hash
 if not request.user.check_password(request.data.get('current_password','')):return Response({'detail':'Current password is incorrect.'},status=400)
 password=request.data.get('new_password','')
 try:validate_password(password,request.user)
 except ValidationError as e:return Response({'detail':e.messages},status=400)
 request.user.set_password(password);request.user.save();update_session_auth_hash(request,request.user)
 return Response({'ok':True})

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def article_by_slug(request,slug):
 try:article=Article.objects.select_related('category','author').get(slug=slug,status='published')
 except Article.DoesNotExist:return Response(status=404)
 return Response(ArticleSerializer(article).data)
