"""Backend enforcement independent of either frontend."""
from django.conf import settings
from django.http import JsonResponse
from django.utils.cache import patch_vary_headers
from rest_framework.permissions import BasePermission
from rest_framework.throttling import UserRateThrottle

class ActiveEditor(BasePermission):
 def has_permission(self,request,view):
  user=request.user
  return user.is_authenticated and user.is_active and user.role in ['admin','owner']

class UploadThrottle(UserRateThrottle):
 scope='upload'

class APISecurityMiddleware:
 def __init__(self,get_response):self.get_response=get_response
 def __call__(self,request):
  if request.path.startswith('/api/') and request.method not in ['GET','HEAD','OPTIONS']:
   origin=request.headers.get('Origin')
   if origin and origin.rstrip('/') not in settings.ADMIN_ORIGINS:
    response=JsonResponse({'detail':'This origin cannot perform administrative actions.'},status=403)
   else:response=self.get_response(request)
  else:response=self.get_response(request)
  if request.path.startswith('/api/'):
   response['Cache-Control']='no-store' if request.path.startswith('/api/public/') else 'private, no-store'
   response['X-Content-Type-Options']='nosniff'
   response['Content-Security-Policy']="default-src 'none'; frame-ancestors 'none'; base-uri 'none'; sandbox"
   patch_vary_headers(response,['Cookie'])
  return response
