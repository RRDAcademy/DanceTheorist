from django.test import TestCase,Client
from unittest.mock import patch
from datetime import timedelta
from django.contrib.sessions.models import Session
from django.utils import timezone
from rest_framework.test import APIClient
from .models import User,Article
class PublishingTests(TestCase):
 def setUp(self):
  self.owner=User.objects.create_user(username='owner',password='test-long-password',role='owner')
  self.admin=User.objects.create_user(username='editor',password='test-long-password',role='admin')
  self.article=Article.objects.create(title='Private draft',slug='private-draft',body='<p>Draft</p>',author=self.owner)
  self.client=APIClient()
 def test_drafts_are_private(self):
  self.assertEqual(self.client.get('/api/stories/').json(),[])
  self.assertEqual(self.client.get(f'/api/stories/{self.article.pk}/').status_code,404)
  self.assertEqual(self.client.get('/api/stories/private-draft/').status_code,404)
 def test_admin_can_publish_and_body_is_sanitized(self):
  self.client.force_authenticate(self.admin)
  r=self.client.patch(f'/api/stories/{self.article.pk}/',{'status':'published','body':'<p>Hello</p><script>alert(1)</script>'},format='json')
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
  self.assertIn(self.client.post('/api/stories/',{'title':'Test'}).status_code,[401,403])
  self.assertIn(self.client.post('/api/users/',{'username':'stranger'}).status_code,[401,403])
 def test_login_requires_csrf(self):
  client=Client(enforce_csrf_checks=True)
  self.assertEqual(client.post('/api/login/',data='{"username":"owner","password":"test-long-password"}',content_type='application/json').status_code,403)
 def test_cookie_login_and_logout(self):
  client=Client(enforce_csrf_checks=True)
  token=client.get('/api/csrf/').json()['csrfToken']
  response=client.post('/api/login/',data={'username':'owner','password':'test-long-password','turnstile_token':'test-pass'},content_type='application/json',HTTP_X_CSRFTOKEN=token)
  self.assertEqual(response.status_code,200)
  self.assertEqual(client.get('/api/me/').json()['role'],'owner')
  session_key=client.cookies['sessionid'].value
  self.assertTrue(Session.objects.filter(session_key=session_key).exists())
  token=client.get('/api/csrf/').json()['csrfToken']
  logged_out=client.post('/api/logout/',data='{}',content_type='application/json',HTTP_X_CSRFTOKEN=token)
  self.assertEqual(logged_out.status_code,200)
  self.assertFalse(Session.objects.filter(session_key=session_key).exists())
  self.assertNotEqual(client.get('/api/me/').status_code,200)
 def test_authenticated_session_expires_at_next_johannesburg_midnight(self):
  client=Client(enforce_csrf_checks=True)
  token=client.get('/api/csrf/').json()['csrfToken']
  response=client.post('/api/login/',data='{"username":"owner","password":"test-long-password","turnstile_token":"test-pass"}',content_type='application/json',HTTP_X_CSRFTOKEN=token)
  self.assertEqual(response.status_code,200)
  session_key=client.cookies['sessionid'].value
  login_day=client.session.get('admin_login_date')
  self.assertEqual(login_day,timezone.localdate().isoformat())
  with patch('publication.security.timezone.localdate',return_value=timezone.localdate()+timedelta(days=1)):
   result=client.get('/api/me/')
  self.assertEqual(result.status_code,401)
  self.assertFalse(Session.objects.filter(session_key=session_key).exists())
 def test_editor_can_save_publication_formatting_for_public_readers(self):
  self.client.force_authenticate(self.admin)
  markup='<h2>About us</h2><p><b>Dance</b> &amp; teaching</p><ul><li>Ideas</li></ul>'
  response=self.client.patch('/api/settings/',{'about':markup},format='json')
  self.assertEqual(response.status_code,200)
  self.assertEqual(response.json()['about'],markup)
  self.client.force_authenticate(None)
  self.assertEqual(self.client.get('/api/settings/').json()['about'],markup)
 def test_public_cannot_modify_settings(self):
  self.assertEqual(self.client.patch('/api/settings/',{'about':'Overwrite'},format='json').status_code,403)
 def test_pdf_upload_is_rejected(self):
  from django.core.files.uploadedfile import SimpleUploadedFile
  self.client.force_authenticate(self.admin)
  pdf=SimpleUploadedFile('reference.pdf',b'%PDF-1.4\nReference',content_type='application/pdf')
  self.assertEqual(self.client.post('/api/upload/',{'file':pdf,'article':self.article.pk},format='multipart').status_code,400)

 def test_uploaded_html_is_rejected(self):
  from django.core.files.uploadedfile import SimpleUploadedFile
  self.client.force_authenticate(self.admin)
  f=SimpleUploadedFile('bad.png',b'<html>bad</html>',content_type='image/png')
  self.assertEqual(self.client.post('/api/upload/',{'file':f,'article':self.article.pk},format='multipart').status_code,400)


class ArticleDeletionTests(TestCase):
 def setUp(self):
  self.user=User.objects.create_user(username='delete-editor',password='test-long-password')
  self.article=Article.objects.create(title='Delete me',slug='delete-me',author=self.user)
  self.client=APIClient()
 def test_anonymous_cannot_delete(self):
  self.assertIn(self.client.delete(f'/api/stories/{self.article.pk}/').status_code,[403,404])
  self.assertTrue(Article.objects.filter(pk=self.article.pk).exists())
 def test_deletion_removes_article_media_and_files(self):
  import tempfile
  from pathlib import Path
  from django.test import override_settings
  from .models import Media
  from .storage import LocalStorage
  self.client.force_authenticate(self.user)
  with tempfile.TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory)):
   for key,kind in [('image.png','image/png')]:
    LocalStorage().put(key,b'content',kind)
    Media.objects.create(article=self.article,provider='local',key=key,name=key,content_type=kind)
   response=self.client.delete(f'/api/stories/{self.article.pk}/')
   self.assertEqual(response.status_code,204)
   self.assertFalse(Article.objects.filter(pk=self.article.pk).exists())
   self.assertFalse(Media.objects.filter(article_id=self.article.pk).exists())
   self.assertFalse((Path(directory)/'media/image.png').exists())
 def test_storage_failure_keeps_article_for_retry(self):
  from unittest.mock import patch
  from .models import Media
  Media.objects.create(article=self.article,provider='supabase',key='image.png',name='image',content_type='image/png')
  self.client.force_authenticate(self.user)
  with patch('publication.storage.SupabaseStorage.delete_many',side_effect=OSError):
   self.assertEqual(self.client.delete(f'/api/stories/{self.article.pk}/').status_code,503)
  self.assertTrue(Article.objects.filter(pk=self.article.pk).exists())
  self.assertTrue(Media.objects.filter(article=self.article).exists())

class RichTextTests(TestCase):
 def test_publication_preserves_legacy_plain_text(self):
  from .api import SettingsSerializer
  from .models import PublicationSettings
  value='Dance & teaching\nIdeas < movement > practice'
  instance=PublicationSettings(about=value)
  html=SettingsSerializer(instance).data['about']
  self.assertEqual(html,'<p>Dance &amp; teaching<br>Ideas &lt; movement &gt; practice</p>')
  serializer=SettingsSerializer(instance,data={'about':html},partial=True)
  self.assertTrue(serializer.is_valid(),serializer.errors)
  instance.about=serializer.validated_data['about']
  self.assertEqual(SettingsSerializer(instance).data['about'],html)

 def test_editors_preserve_formatting_and_remove_unsafe_html(self):
  from .api import ArticleSerializer,SettingsSerializer
  from .models import PublicationSettings
  markup='<h2>Ideas</h2><p><b>Bold</b> and <i>italic</i></p><ol><li>First</li></ol><blockquote>Quote</blockquote><div>New line</div><a href="https://example.com">Source</a>'
  unsafe=markup+'<p onclick="alert(1)">Text<img src=x onerror="alert(1)"><a href="javascript:alert(1)">Bad link</a><script>alert(1)</script></p>'
  for field,serializer in [
   ('body',ArticleSerializer(data={'body':unsafe},partial=True)),
   ('about',SettingsSerializer(PublicationSettings(),data={'about':unsafe},partial=True)),
  ]:
   with self.subTest(field=field):
    self.assertTrue(serializer.is_valid(),serializer.errors)
    html=serializer.validated_data[field]
    self.assertIn(markup,html)
    for forbidden in ['onclick','onerror','javascript:','<script','<img']:
     self.assertNotIn(forbidden,html)

 def test_publication_serialization_sanitizes_existing_markup(self):
  from .api import SettingsSerializer
  from .models import PublicationSettings
  instance=PublicationSettings(about='<p onclick="alert(1)">Hello <b>reader</b></p><script>alert(1)</script>')
  html=SettingsSerializer(instance).data['about']
  self.assertIn('<b>reader</b>',html)
  self.assertNotIn('onclick',html)
  self.assertNotIn('<script',html)

class ProfileAndDateTests(TestCase):
 def setUp(self):
  self.user=User.objects.create_user(username='writer',password='test-long-password',first_name='Jane',last_name='Doe',email='jane@example.com')
  self.client=APIClient()
  self.client.force_authenticate(self.user)

 def test_profile_updates_names_and_normalizes_international_phone(self):
  response=self.client.patch('/api/profile/',{'title':'Dr','first_name':'Jane','middle_name':'Mary','last_name':'Doe','email':'jane@example.com','phone_country':'ZA','phone_number':'082 123 4567','role':'owner'},format='json')
  self.assertEqual(response.status_code,200)
  self.assertEqual(response.json()['display_name'],'Dr Jane Mary Doe')
  self.assertEqual(response.json()['phone_number'],'+27821234567')
  self.user.refresh_from_db()
  self.assertEqual(self.user.role,'admin')
  self.assertEqual(self.client.get('/api/me/').json()['display_name'],'Dr Jane Mary Doe')

 def test_invalid_phone_and_empty_required_details_are_rejected(self):
  for data in [{'phone_number':'123','phone_country':'ZA'},{'phone_country':'XX'},{'first_name':''},{'last_name':''},{'email':'not-an-email'}]:
   with self.subTest(data=data):
    self.assertEqual(self.client.patch('/api/profile/',data,format='json').status_code,400)

 def test_profiles_are_private_and_self_only(self):
  other=User.objects.create_user(username='other')
  response=self.client.patch('/api/profile/',{'id':other.pk,'first_name':'Updated'},format='json')
  self.assertEqual(response.status_code,200)
  self.user.refresh_from_db();other.refresh_from_db()
  self.assertEqual(self.user.first_name,'Updated')
  self.assertEqual(other.first_name,'')
  self.client.force_authenticate(None)
  self.assertIn(self.client.get('/api/profile/').status_code,[401,403])
  self.assertIn(self.client.post('/api/profile/photo/').status_code,[401,403])

 def test_phone_countries_include_south_africa_and_other_countries(self):
  countries=self.client.get('/api/phone-countries/').json()
  self.assertIn({'region':'ZA','calling_code':'+27'},countries)
  self.assertIn({'region':'GB','calling_code':'+44'},countries)

 def test_public_author_info_has_name_but_no_private_contacts(self):
  article=Article.objects.create(title='Public',slug='public',status='published',author=self.user)
  self.client.force_authenticate(None)
  data=self.client.get(f'/api/stories/{article.pk}/').json()
  self.assertEqual(data['author_name'],'Jane Doe')
  self.assertEqual(data['author_photo_url'],'')
  self.assertNotIn('email',data)
  self.assertNotIn('phone_number',data)
  self.assertNotIn('jane@example.com',str(data))

 def test_missing_names_fall_back_to_username(self):
  self.user.first_name='';self.user.last_name=''
  self.assertEqual(self.user.get_full_name(),'writer')

 def test_backend_formats_johannesburg_date_across_midnight(self):
  from datetime import datetime,timezone as dt_timezone
  from django.utils import timezone
  from .api import ArticleSerializer
  article=Article.objects.create(title='Date',slug='date',author=self.user,published_at=datetime(2026,12,21,23,30,tzinfo=dt_timezone.utc))
  with timezone.override('Pacific/Honolulu'):
   data=ArticleSerializer(article).data
  self.assertEqual(data['published_date'],'22/12/2026')
  self.assertEqual(data['published_time'],'01:30')
  self.assertEqual(data['display_timezone'],'Africa/Johannesburg')

 def test_client_cannot_supply_publication_timestamps(self):
  from datetime import datetime,timezone as dt_timezone
  from unittest.mock import patch
  article=Article.objects.create(title='Date',slug='date',author=self.user)
  now=datetime(2026,12,21,23,30,tzinfo=dt_timezone.utc)
  with patch('publication.api.timezone.now',return_value=now):
   response=self.client.patch(f'/api/stories/{article.pk}/',{'status':'published','published_at':'1999-01-01T00:00:00Z','published_date':'01/01/1999'},format='json')
  self.assertEqual(response.status_code,200)
  article.refresh_from_db()
  self.assertEqual(article.published_at,now)
  self.assertEqual(response.json()['published_date'],'22/12/2026')
  self.assertTrue(response.json()['published_at'].endswith('+02:00'))

 def test_profile_photo_upload_public_read_and_removal(self):
  import io,tempfile
  from pathlib import Path
  from PIL import Image
  from django.test import override_settings
  from django.core.files.uploadedfile import SimpleUploadedFile
  with tempfile.TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory),STORAGE_BACKEND='local'):
   image=io.BytesIO();Image.new('RGB',(800,600),'red').save(image,format='PNG')
   response=self.client.post('/api/profile/photo/',{'photo':SimpleUploadedFile('face.png',image.getvalue(),content_type='image/png')},format='multipart')
   self.assertEqual(response.status_code,200)
   url=response.json()['photo_url']
   self.assertTrue(url.startswith(f'/api/authors/{self.user.pk}/photo/'))
   self.client.force_authenticate(None)
   photo=self.client.get(url)
   self.assertEqual(photo.status_code,200)
   with Image.open(io.BytesIO(photo.content)) as result:
    self.assertEqual(result.format,'JPEG')
    self.assertLessEqual(max(result.size),512)
   self.client.force_authenticate(self.user)
   self.assertEqual(self.client.delete('/api/profile/photo/').json()['photo_url'],'')
   self.assertEqual(self.client.get(url).status_code,404)
   self.assertEqual(list((Path(directory)/'media/authors').iterdir()),[])

 def test_profile_photo_rejects_non_images(self):
  from django.core.files.uploadedfile import SimpleUploadedFile
  response=self.client.post('/api/profile/photo/',{'photo':SimpleUploadedFile('fake.png',b'<script>test</script>',content_type='image/png')},format='multipart')
  self.assertEqual(response.status_code,400)

class AutomaticSlugTests(TestCase):
 def setUp(self):
  self.user=User.objects.create_user(username='slug-editor',password='test-long-password')
 def test_slug_is_short_and_full_title_is_preserved(self):
  from .api import ArticleSerializer
  title='A thoughtful story about dance and education '*5
  serializer=ArticleSerializer(data={'title':title,'body':'Story'})
  self.assertTrue(serializer.is_valid(),serializer.errors)
  article=serializer.save(author=self.user)
  self.assertEqual(article.title,title.strip())
  self.assertLessEqual(len(article.slug),80)
 def test_duplicate_titles_have_distinct_slugs(self):
  from .api import ArticleSerializer
  slugs=[]
  for _ in range(2):
   serializer=ArticleSerializer(data={'title':'Same title'})
   self.assertTrue(serializer.is_valid(),serializer.errors)
   slugs.append(serializer.save(author=self.user).slug)
  self.assertNotEqual(*slugs)
 def test_title_edit_and_supplied_slug_preserve_existing_url(self):
  from .api import ArticleSerializer
  article=Article.objects.create(title='Original',slug='original-url',author=self.user)
  serializer=ArticleSerializer(article,data={'title':'Changed','slug':'override'},partial=True)
  self.assertTrue(serializer.is_valid(),serializer.errors)
  self.assertEqual(serializer.save().slug,'original-url')
 def test_non_latin_title_has_valid_fallback_slug(self):
  from .api import ArticleSerializer
  serializer=ArticleSerializer(data={'title':'舞蹈'})
  self.assertTrue(serializer.is_valid(),serializer.errors)
  self.assertTrue(serializer.save(author=self.user).slug.startswith('story-'))
