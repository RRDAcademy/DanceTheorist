from django.test import TestCase,Client
from rest_framework.test import APIClient
from .models import User,Article
class PublishingTests(TestCase):
 def setUp(self):
  self.owner=User.objects.create_user(username='owner',password='test-long-password',role='owner')
  self.admin=User.objects.create_user(username='editor',password='test-long-password',role='admin')
  self.article=Article.objects.create(title='Private draft',slug='private-draft',body='<p>Draft</p>',author=self.owner)
  self.client=APIClient()
 def test_drafts_are_private(self):
  self.assertEqual(self.client.get('/api/articles/').json(),[])
  self.assertEqual(self.client.get(f'/api/articles/{self.article.pk}/').status_code,404)
  self.assertEqual(self.client.get('/api/stories/private-draft/').status_code,404)
 def test_admin_can_publish_and_body_is_sanitized(self):
  self.client.force_authenticate(self.admin)
  r=self.client.patch(f'/api/articles/{self.article.pk}/',{'status':'published','body':'<p>Hello</p><script>alert(1)</script>'},format='json')
  self.assertEqual(r.status_code,200)
  self.assertNotIn('<script',r.json()['body'])
  self.assertIsNotNone(r.json()['published_at'])
  self.client.force_authenticate(None)
  self.assertEqual(self.client.get('/api/stories/private-draft/').status_code,200)
 def test_admin_cannot_manage_accounts(self):
  self.client.force_authenticate(self.admin)
  self.assertEqual(self.client.get('/api/users/').status_code,403)
 def test_last_owner_is_preserved(self):
  self.client.force_authenticate(self.owner)
  self.assertEqual(self.client.patch(f'/api/users/{self.owner.pk}/',{'is_active':False},format='json').status_code,400)
  self.assertEqual(self.client.patch(f'/api/users/{self.owner.pk}/',{'role':'admin'},format='json').status_code,400)
 def test_anonymous_cannot_write_or_sign_up(self):
  self.assertIn(self.client.post('/api/articles/',{'title':'Test'}).status_code,[401,403])
  self.assertIn(self.client.post('/api/users/',{'username':'stranger'}).status_code,[401,403])
 def test_login_requires_csrf(self):
  client=Client(enforce_csrf_checks=True)
  self.assertEqual(client.post('/api/login/',data='{"username":"owner","password":"test-long-password"}',content_type='application/json').status_code,403)
 def test_cookie_login_and_logout(self):
  client=Client(enforce_csrf_checks=True)
  token=client.get('/api/csrf/').json()['csrfToken']
  response=client.post('/api/login/',data={'username':'owner','password':'test-long-password'},content_type='application/json',HTTP_X_CSRFTOKEN=token)
  self.assertEqual(response.status_code,200)
  self.assertEqual(client.get('/api/me/').json()['role'],'owner')
 def test_public_cannot_modify_settings(self):
  self.assertEqual(self.client.patch('/api/settings/',{'about':'Overwrite'},format='json').status_code,403)
 def test_media_remain_private_until_publication(self):
  import tempfile
  from django.test import override_settings
  from django.core.files.uploadedfile import SimpleUploadedFile
  from pathlib import Path
  with tempfile.TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory),STORAGE_BACKEND='local'):
   self.client.force_authenticate(self.admin)
   upload=SimpleUploadedFile('reference.pdf',b'%PDF-1.4\nReference',content_type='application/pdf')
   response=self.client.post('/api/upload/',{'file':upload,'article':self.article.pk},format='multipart')
   self.assertEqual(response.status_code,201)
   url=response.json()['url']
   self.client.force_authenticate(None)
   self.assertEqual(self.client.get(url).status_code,404)
   self.article.status='published';self.article.save()
   self.assertEqual(self.client.get(url).status_code,200)
 def test_uploaded_html_is_rejected(self):
  from django.core.files.uploadedfile import SimpleUploadedFile
  self.client.force_authenticate(self.admin)
  f=SimpleUploadedFile('bad.png',b'<html>bad</html>',content_type='image/png')
  self.assertEqual(self.client.post('/api/upload/',{'file':f,'article':self.article.pk},format='multipart').status_code,400)

class ArticleBlockTests(TestCase):
 def setUp(self):
  self.user=User.objects.create_user(username='block-editor',password='test-long-password')
  self.article=Article.objects.create(title='Layout',slug='layout',author=self.user)
 def test_block_html_is_sanitized(self):
  from .api import ArticleSerializer
  s=ArticleSerializer(self.article,data={'blocks':[{'type':'text','text':'<p>Story</p><script>alert(1)</script>'}]},partial=True)
  self.assertTrue(s.is_valid(),s.errors)
  self.assertNotIn('<script>',s.validated_data['blocks'][0]['text'])
 def test_image_from_another_article_is_rejected(self):
  from .api import ArticleSerializer
  from .models import Media
  other=Article.objects.create(title='Other',slug='other',author=self.user)
  image=Media.objects.create(article=other,provider='local',key='other.png',name='Other',content_type='image/png')
  s=ArticleSerializer(self.article,data={'blocks':[{'type':'image','media_id':image.pk}]},partial=True)
  self.assertFalse(s.is_valid())
 def test_unknown_block_type_is_rejected(self):
  from .api import ArticleSerializer
  s=ArticleSerializer(self.article,data={'blocks':[{'type':'unknown'}]},partial=True)
  self.assertFalse(s.is_valid())

class ArticleDeletionTests(TestCase):
 def setUp(self):
  self.user=User.objects.create_user(username='delete-editor',password='test-long-password')
  self.article=Article.objects.create(title='Delete me',slug='delete-me',author=self.user)
  self.client=APIClient()
 def test_anonymous_cannot_delete(self):
  self.assertIn(self.client.delete(f'/api/articles/{self.article.pk}/').status_code,[403,404])
  self.assertTrue(Article.objects.filter(pk=self.article.pk).exists())
 def test_deletion_removes_article_media_and_files(self):
  import tempfile
  from pathlib import Path
  from django.test import override_settings
  from .models import Media
  from .storage import LocalStorage
  self.client.force_authenticate(self.user)
  with tempfile.TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory)):
   for key,kind in [('image.png','image/png'),('file.pdf','application/pdf')]:
    LocalStorage().put(key,b'content',kind)
    Media.objects.create(article=self.article,provider='local',key=key,name=key,content_type=kind)
   response=self.client.delete(f'/api/articles/{self.article.pk}/')
   self.assertEqual(response.status_code,204)
   self.assertFalse(Article.objects.filter(pk=self.article.pk).exists())
   self.assertFalse(Media.objects.filter(article_id=self.article.pk).exists())
   self.assertFalse((Path(directory)/'media/image.png').exists())
   self.assertFalse((Path(directory)/'media/file.pdf').exists())
 def test_storage_failure_keeps_article_for_retry(self):
  from unittest.mock import patch
  from .models import Media
  Media.objects.create(article=self.article,provider='supabase',key='image.png',name='image',content_type='image/png')
  self.client.force_authenticate(self.user)
  with patch('publication.storage.SupabaseStorage.delete_many',side_effect=OSError):
   self.assertEqual(self.client.delete(f'/api/articles/{self.article.pk}/').status_code,503)
  self.assertTrue(Article.objects.filter(pk=self.article.pk).exists())
  self.assertTrue(Media.objects.filter(article=self.article).exists())
