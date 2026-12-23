"""Backend enforcement independent of either frontend."""
from django.conf import settings
from django.http import JsonResponse
from django.contrib.auth import logout
from django.utils import timezone
from django.utils.cache import patch_vary_headers
from rest_framework.permissions import BasePermission
from rest_framework.throttling import UserRateThrottle
from ipaddress import ip_address
import hmac
import os

class ActiveEditor(BasePermission):
 def has_permission(self,request,view):
  user=request.user
  return user.is_authenticated and user.is_active and user.role in ['admin','owner']

class UploadThrottle(UserRateThrottle):
 scope='upload'

class APISecurityMiddleware:
 def __init__(self,get_response):self.get_response=get_response
 def __call__(self,request):
  # Only the server-side frontend proxies know this shared secret. They pass
  # Vercel's normalized client IP so DRF does not throttle every reader as the
  # same serverless function address. Direct callers cannot spoof this header.
  secret=getattr(settings,'BACKEND_PROXY_SECRET','')
  supplied=request.headers.get('X-DT-Proxy-Secret','')
  client_ip=request.headers.get('X-DT-Client-IP','')
  trusted_proxy=bool(secret and hmac.compare_digest(supplied,secret))
  if trusted_proxy:
   try:request.META['REMOTE_ADDR']=str(ip_address(client_ip))
   except ValueError:pass
  if request.path.startswith('/api/') and request.method not in ['GET','HEAD','OPTIONS']:
   origin=request.headers.get('Origin')
   if os.getenv('VERCEL') and not settings.DEBUG and not trusted_proxy:
    response=JsonResponse({'detail':'Use the configured application gateway.'},status=403)
   elif origin and origin.rstrip('/') not in settings.ADMIN_ORIGINS:
    response=JsonResponse({'detail':'This origin cannot perform administrative actions.'},status=403)
   else:response=self.get_response(request)
  else:response=self.get_response(request)
  if request.path.startswith('/api/'):
   response['Cache-Control']='no-store' if request.path.startswith('/api/public/') else 'private, no-store'
   response['X-Content-Type-Options']='nosniff'
   response['Content-Security-Policy']="default-src 'none'; frame-ancestors 'none'; base-uri 'none'; sandbox"
   patch_vary_headers(response,['Cookie'])
  return response

class DailyAdminSessionMiddleware:
 def __init__(self,get_response):self.get_response=get_response
 def __call__(self,request):
  if request.user.is_authenticated and request.session.get('admin_login_date')!=timezone.localdate().isoformat():
   logout(request)
   if request.path.startswith('/api/'):
    response=JsonResponse({'detail':'Your admin session expired at midnight. Sign in again.'},status=401)
    response['Cache-Control']='private, no-store'
    response['X-Content-Type-Options']='nosniff'
    return response
  return self.get_response(request)
