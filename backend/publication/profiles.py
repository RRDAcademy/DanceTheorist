"""Authenticated profile editing and safe public author photos."""
import io
import uuid
import warnings
import phonenumbers
from PIL import Image,ImageOps,UnidentifiedImageError
from django.conf import settings
from django.db import transaction
from django.http import HttpResponse
from rest_framework import serializers,permissions
from rest_framework.exceptions import APIException
from rest_framework.decorators import api_view,permission_classes,throttle_classes
from rest_framework.response import Response
from .models import User
from .security import UploadThrottle
from .storage import storage

class ProfileSerializer(serializers.ModelSerializer):
 photo_url=serializers.CharField(read_only=True)
 photo_preview=serializers.CharField(read_only=True)
 display_name=serializers.CharField(source='get_full_name',read_only=True)
 class Meta:
  model=User
  fields=['id','username','role','title','first_name','middle_name','last_name','email','phone_country','phone_number','photo_url','photo_preview','display_name']
  read_only_fields=['id','username','role','photo_url','display_name']
  extra_kwargs={'first_name':{'allow_blank':False},'last_name':{'allow_blank':False},'email':{'allow_blank':False}}
 def validate_phone_country(self,value):
  value=value.upper()
  if value not in phonenumbers.SUPPORTED_REGIONS:raise serializers.ValidationError('Choose a valid phone country.')
  return value
 def validate(self,data):
  if 'phone_number' in data or 'phone_country' in data:
   number=data.get('phone_number',self.instance.phone_number)
   country=data.get('phone_country',self.instance.phone_country)
   if number:
    try:
     parsed=phonenumbers.parse(number,country)
     valid=phonenumbers.is_valid_number_for_region(parsed,country)
    except phonenumbers.NumberParseException:valid=False
    if not valid:raise serializers.ValidationError({'phone_number':'Enter a valid phone number for the selected country.'})
    data['phone_number']=phonenumbers.format_number(parsed,phonenumbers.PhoneNumberFormat.E164)
  return data

@api_view(['GET','PATCH'])
def profile(request):
 if request.method=='PATCH':
  serializer=ProfileSerializer(request.user,data=request.data,partial=True)
  serializer.is_valid(raise_exception=True)
  serializer.save()
 return Response(ProfileSerializer(request.user).data)

@api_view(['GET'])
def phone_countries(request):
 return Response([{'region':region,'calling_code':f'+{phonenumbers.country_code_for_region(region)}'} for region in sorted(phonenumbers.SUPPORTED_REGIONS)])

def prepare_photo(file):
 if not file or file.size>4_000_000:raise serializers.ValidationError({'photo':'Choose an image under 4 MB.'})
 try:
  with warnings.catch_warnings():
   warnings.simplefilter('error',Image.DecompressionBombWarning)
   with Image.open(file,formats=['JPEG','PNG','WEBP']) as image:
    if image.width*image.height>20_000_000:raise ValueError('Image is too large')
    image.load()
    image=ImageOps.exif_transpose(image).convert('RGB')
    image.thumbnail((512,512))
    # A fresh image strips uploaded EXIF, comments, and other metadata.
    clean=Image.new('RGB',image.size)
    clean.paste(image)
    output=io.BytesIO()
    clean.save(output,format='JPEG',quality=85)
    return output.getvalue()
 except (UnidentifiedImageError,OSError,ValueError,Image.DecompressionBombError,Image.DecompressionBombWarning):
  raise serializers.ValidationError({'photo':'Choose a valid PNG, JPEG or WebP image up to 20 megapixels.'})

@api_view(['POST','DELETE'])
@throttle_classes([UploadThrottle])
def profile_photo(request):
 key='';preview=''
 if request.method=='POST':
  data=prepare_photo(request.FILES.get('photo'))
  from .images import make_placeholder
  preview=make_placeholder(data)
  key='authors/'+str(uuid.uuid4())+'.jpg'
  try:storage().put(key,data,'image/jpeg')
  except Exception:return Response({'detail':'Photo storage is unavailable. Please try again.'},status=503)
 old_key='';old_provider='';old_data=None
 try:
  with transaction.atomic():
   user=User.objects.select_for_update().get(pk=request.user.pk)
   old_key,old_provider=user.photo_key,user.photo_provider
   if old_key:
    try:
     old_data=storage(old_provider).get(old_key)
     storage(old_provider).delete_many([old_key])
    except Exception:
     error=APIException('The previous photo could not be permanently removed. Your profile was not changed. Please try again.')
     error.status_code=503
     raise error from None
   user.photo_key=key
   user.photo_provider=settings.STORAGE_BACKEND if key else ''
   user.photo_preview=preview
   user.save(update_fields=['photo_key','photo_provider','photo_preview'])
 except Exception:
  if old_key and old_data is not None:
   try:storage(old_provider).put(old_key,old_data,'image/jpeg')
   except Exception:pass
  if key:
   try:storage().delete_many([key])
   except Exception:pass
  raise
 return Response(ProfileSerializer(user).data)

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def author_photo(request,pk):
 try:user=User.objects.get(pk=pk,is_active=True)
 except User.DoesNotExist:return Response(status=404)
 if not user.photo_key:return Response(status=404)
 try:data=storage(user.photo_provider).get(user.photo_key)
 except Exception:return Response(status=503)
 response=HttpResponse(data,content_type='image/jpeg')
 response['Cache-Control']='no-store'
 response['X-Content-Type-Options']='nosniff'
 return response
