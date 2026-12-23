import io
import tempfile
from pathlib import Path
from datetime import datetime,timezone
from django.core.cache import caches
from django.test import TestCase,Client,override_settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone as django_timezone
from PIL import Image
from rest_framework.test import APIClient
from .models import User,Article,Category,Media,PublicationSettings
from .api import ArticleSerializer
from .public_cache import invalidate_public

class SecurityAndCachingTests(TestCase):
 @classmethod
 def setUpTestData(cls):
  cls.owner=User.objects.create_user(username='security-owner',password='test-long-password',role='owner')
  cls.editor=User.objects.create_user(username='security-editor',password='test-long-password')
  cls.published=Article.objects.create(title='Published',slug='published-secure',body='<p>Published body</p>',status='published',author=cls.editor)
  cls.draft=Article.objects.create(title='Private draft',slug='private-secure',body='<p>Secret draft</p>',author=cls.editor)
 def setUp(self):
  caches['default'].clear();caches['public'].clear()
  self.client=APIClient()

 def mark_admin_session(self,client):
  session=client.session
  session['admin_login_date']=django_timezone.localdate().isoformat()
  session.save()

 def test_public_api_is_published_only_even_with_an_admin_session_and_filters(self):
  self.client.force_authenticate(self.owner)
  response=self.client.get('/api/public/stories/?published=0&status=draft')
  self.assertEqual([item['id'] for item in response.json()],[self.published.pk])
  self.assertEqual(self.client.get(f'/api/public/stories/{self.draft.pk}/').status_code,404)
  self.assertEqual(self.client.get('/api/public/stories/private-secure/').status_code,404)

 def test_public_api_rejects_all_writes_even_for_owner(self):
  self.client.force_authenticate(self.owner)
  for endpoint in ['/api/public/stories/',f'/api/public/stories/{self.published.pk}/','/api/public/settings/','/api/public/categories/']:
   for method in ['post','patch','delete']:
    with self.subTest(endpoint=endpoint,method=method):
     self.assertEqual(getattr(self.client,method)(endpoint,{},format='json').status_code,405)

 def test_anonymous_backend_writes_are_denied(self):
  for endpoint in ['/api/profile/','/api/settings/',f'/api/stories/{self.published.pk}/','/api/users/1/']:
   with self.subTest(endpoint=endpoint):self.assertIn(self.client.patch(endpoint,{},format='json').status_code,[401,403])

 def test_public_origin_cannot_write_even_with_valid_session_and_csrf(self):
  client=Client(enforce_csrf_checks=True)
  client.force_login(self.owner)
  self.mark_admin_session(client)
  token=client.get('/api/csrf/').json()['csrfToken']
  response=client.patch(f'/api/stories/{self.published.pk}/',data={'title':'Untrusted change'},content_type='application/json',HTTP_X_CSRFTOKEN=token,HTTP_ORIGIN='http://localhost:3000')
  self.assertEqual(response.status_code,403)
  self.published.refresh_from_db();self.assertEqual(self.published.title,'Published')

 def test_admin_origin_still_requires_csrf(self):
  client=Client(enforce_csrf_checks=True);client.force_login(self.owner)
  self.mark_admin_session(client)
  response=client.patch(f'/api/stories/{self.published.pk}/',data={'title':'No csrf'},content_type='application/json',HTTP_ORIGIN='http://localhost:3001')
  self.assertEqual(response.status_code,403)

 def test_admin_origin_accepts_session_and_valid_csrf(self):
  client=Client(enforce_csrf_checks=True);client.force_login(self.owner)
  self.mark_admin_session(client)
  token=client.get('/api/csrf/').json()['csrfToken']
  response=client.patch(f'/api/stories/{self.published.pk}/',data={'title':'Authorized change'},content_type='application/json',HTTP_X_CSRFTOKEN=token,HTTP_ORIGIN='http://localhost:3001')
  self.assertEqual(response.status_code,200)

 def test_public_cache_hit_does_not_query_database(self):
  url=f'/api/public/stories/{self.published.pk}/'
  self.assertEqual(self.client.get(url).status_code,200)
  with self.assertNumQueries(0):response=self.client.get(url)
  self.assertEqual(response.status_code,200)
  self.assertEqual(response.json()['body'],'<p>Published body</p>')
  self.assertEqual(response['Cache-Control'],'no-store')

 def test_edit_invalidates_article_and_summary_after_commit(self):
  detail=f'/api/public/stories/{self.published.pk}/'
  self.client.get(detail);self.client.get('/api/public/stories/')
  with self.captureOnCommitCallbacks(execute=True):
   self.published.title='Changed title';self.published.body='<p>Changed text</p>';self.published.save()
  self.assertEqual(self.client.get(detail).json()['body'],'<p>Changed text</p>')
  self.assertEqual(self.client.get('/api/public/stories/').json()[0]['title'],'Changed title')

 def test_unpublish_and_delete_invalidate_cached_detail_and_lists(self):
  detail=f'/api/public/stories/{self.published.pk}/'
  self.client.get(detail);self.client.get('/api/public/stories/')
  with self.captureOnCommitCallbacks(execute=True):
   self.published.status='draft';self.published.save()
  self.assertEqual(self.client.get(detail).status_code,404)
  self.assertEqual(self.client.get('/api/public/stories/').json(),[])
  with self.captureOnCommitCallbacks(execute=True):
   self.published.status='published';self.published.save()
  self.assertEqual(self.client.get(detail).status_code,200)
  with self.captureOnCommitCallbacks(execute=True):self.published.delete()
  self.assertEqual(self.client.get(detail).status_code,404)

 def test_profile_and_settings_edits_invalidate_public_content(self):
  detail=f'/api/public/stories/{self.published.pk}/'
  self.client.get(detail);self.client.get('/api/public/settings/')
  with self.captureOnCommitCallbacks(execute=True):
   self.editor.first_name='Updated';self.editor.last_name='Author';self.editor.save()
   PublicationSettings.objects.create(pk=1,about='<p>Updated about</p>')
  self.assertEqual(self.client.get(detail).json()['author_name'],'Updated Author')
  self.assertEqual(self.client.get('/api/public/settings/').json()['about'],'<p>Updated about</p>')

 def test_category_changes_do_not_leave_stale_cache(self):
  self.client.get('/api/public/categories/')
  with self.captureOnCommitCallbacks(execute=True):Category.objects.create(name='News',slug='news')
  self.assertEqual(self.client.get('/api/public/categories/').json()[0]['name'],'News')

 def test_summary_has_no_full_body_or_private_contacts(self):
  data=self.client.get('/api/public/stories/').json()[0]
  for field in ['body','blocks','references','email','phone_number']:self.assertNotIn(field,data)
  self.assertNotIn('password',str(data))

 def test_legacy_unsafe_html_is_sanitized_before_admin_or_public_rendering(self):
  self.published.body='<p onclick="alert(1)">Text<a href="javascript:alert(1)">link</a><img src=x onerror="alert(1)"></p><svg onload="alert(1)"></svg>'
  self.published.save()
  self.client.force_authenticate(self.editor)
  for prefix in ['stories','public/stories']:
   data=self.client.get(f'/api/{prefix}/{self.published.pk}/').json()
   html=data['body']
   for forbidden in ['onclick','javascript:','<img','onerror','<svg','<script']:
    self.assertNotIn(forbidden,html)

 def test_cache_is_not_poisoned_by_unknown_queries_or_admin_data(self):
  self.client.force_authenticate(self.owner)
  self.assertEqual(len(self.client.get('/api/stories/').json()),2)
  self.assertEqual(len(self.client.get('/api/public/stories/?status=draft').json()),1)
  self.client.force_authenticate(None)
  self.assertEqual(len(self.client.get('/api/public/stories/').json()),1)

 def test_public_media_never_uses_admin_session_for_draft_access(self):
  item=Media.objects.create(article=self.draft,provider='local',key='private.png',name='private',content_type='image/png')
  self.client.force_authenticate(self.owner)
  self.assertEqual(self.client.get(f'/api/public/media/{item.pk}/').status_code,404)

 def test_cached_media_is_removed_when_article_is_unpublished(self):
  with tempfile.TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory)):
   from .storage import storage
   storage('local').put('published.png',b'image-data','image/png')
   item=Media.objects.create(article=self.published,provider='local',key='published.png',name='document',content_type='image/png')
   url=f'/api/public/media/{item.pk}/'
   self.assertEqual(self.client.get(url).status_code,200)
   with self.captureOnCommitCallbacks(execute=True):
    self.published.status='draft';self.published.save()
   self.assertEqual(self.client.get(url).status_code,404)

 def test_fake_image_magic_is_rejected_and_valid_image_is_reencoded(self):
  self.client.force_authenticate(self.editor)
  fake=SimpleUploadedFile('fake.png',b'\x89PNG\r\n\x1a\n<script>bad</script>',content_type='image/png')
  self.assertEqual(self.client.post('/api/upload/',{'article':self.published.pk,'file':fake},format='multipart').status_code,400)
  with tempfile.TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory),STORAGE_BACKEND='local'):
   image=io.BytesIO();Image.new('RGB',(20,20),'red').save(image,format='PNG')
   response=self.client.post('/api/upload/',{'article':self.published.pk,'file':SimpleUploadedFile('real.png',image.getvalue(),content_type='image/png')},format='multipart')
   self.assertEqual(response.status_code,201)
   self.assertEqual(response.json()['content_type'],'image/webp')

 def test_private_responses_and_csrf_tokens_are_not_cacheable(self):
  self.client.force_authenticate(self.owner)
  for endpoint in ['/api/me/','/api/profile/','/api/csrf/','/api/stories/']:
   self.assertEqual(self.client.get(endpoint)['Cache-Control'],'private, no-store')

 def test_invalid_login_types_return_validation_error(self):
  client=Client()
  for password in [None,{},[],123]:
   self.assertEqual(client.post('/api/login/',{'username':'test','password':password},content_type='application/json').status_code,400)

 def test_storage_keys_cannot_escape_media_root(self):
  from .storage import LocalStorage
  with self.assertRaises(ValueError):LocalStorage().get('../config/settings.py')

 def test_private_cors_is_only_enabled_for_admin_origin(self):
  self.client.force_authenticate(self.owner)
  public=self.client.get('/api/profile/',HTTP_ORIGIN='http://localhost:3000')
  admin=self.client.get('/api/profile/',HTTP_ORIGIN='http://localhost:3001')
  self.assertNotIn('Access-Control-Allow-Origin',public)
  self.assertEqual(admin['Access-Control-Allow-Origin'],'http://localhost:3001')

 def test_content_cache_failure_loads_current_published_data(self):
  from unittest.mock import patch,MagicMock
  url=f'/api/public/stories/{self.published.pk}/'
  self.client.get(url)
  self.published.status='draft';self.published.save()
  unavailable=MagicMock();unavailable.get.side_effect=OSError('cache unavailable')
  with patch('publication.public_cache.caches',{'public':unavailable}),self.assertLogs('publication.public_cache',level='ERROR'):
   self.assertEqual(self.client.get(url).status_code,404)

 def test_rate_limit_store_failure_does_not_allow_unlimited_public_requests(self):
  from unittest.mock import patch
  with patch.object(caches['default'],'get',side_effect=OSError('unavailable')),self.assertLogs('publication.public_cache',level='ERROR'):
   self.assertEqual(self.client.get('/api/public/stories/').status_code,503)

 def test_login_cache_failure_does_not_bypass_login_protection(self):
  from unittest.mock import patch
  with patch.object(caches['default'],'add',side_effect=OSError('unavailable')):
   response=Client().post('/api/login/',{'username':self.owner.username,'password':'test-long-password','turnstile_token':'test-pass'},content_type='application/json')
  self.assertEqual(response.status_code,503)

 def test_rolled_back_edits_do_not_invalidate_public_cache(self):
  from django.db import transaction
  from unittest.mock import patch
  with patch('publication.signals.invalidate_public') as invalidation:
   with self.captureOnCommitCallbacks(execute=True):
    try:
     with transaction.atomic():
      self.published.title='Rolled back';self.published.save()
      raise ValueError('rollback')
    except ValueError:pass
   invalidation.assert_not_called()
  self.published.refresh_from_db()
  self.assertEqual(self.published.title,'Published')

 def test_forwarded_ip_headers_cannot_bypass_public_rate_limit(self):
  from unittest.mock import patch
  from .public_api import PublicThrottle
  with patch.object(PublicThrottle,'THROTTLE_RATES',{'public':'1/minute'}):
   self.assertEqual(self.client.get('/api/public/stories/',HTTP_X_FORWARDED_FOR='192.0.2.1').status_code,200)
   self.assertEqual(self.client.get('/api/public/stories/',HTTP_X_FORWARDED_FOR='192.0.2.2').status_code,429)

 def test_login_rate_limit_cannot_be_bypassed_with_forwarded_headers(self):
  from unittest.mock import patch
  client=Client()
  with patch('publication.api.authenticate',return_value=None):
   for _ in range(10):
    self.assertEqual(client.post('/api/login/',{'username':'target','password':'incorrect','turnstile_token':'test-pass'},content_type='application/json').status_code,400)
   response=client.post('/api/login/',{'username':'target','password':'incorrect','turnstile_token':'test-pass'},content_type='application/json',HTTP_X_FORWARDED_FOR='192.0.2.123')
   self.assertEqual(response.status_code,429)
   self.assertEqual(client.post('/api/login/',{'username':'another-admin','password':'incorrect','turnstile_token':'test-pass'},content_type='application/json').status_code,400)

 def test_public_summary_includes_opening_without_deferred_field_queries(self):
  self.published.body='<p>The opening of the actual story.</p>'
  self.published.save()
  with self.assertNumQueries(2):response=self.client.get('/api/public/stories/')
  data=response.json()[0]
  self.assertEqual(data['opening_text'],'The opening of the actual story...')
  self.assertNotIn('excerpt',data)
  self.assertNotIn('body',data)
