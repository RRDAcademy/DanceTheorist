from django.test import TestCase,SimpleTestCase
from rest_framework.test import APIClient
from .models import User,Article,Media
from .api import ArticleSerializer
from .rich_text import clean_rich_text

class DocumentSanitizerTests(SimpleTestCase):
 def test_supported_styles_and_phone_links_survive(self):
  value=clean_rich_text('<p style="text-align:right;color:#790d20;font-size:24px;line-height:1.15;margin-top:4px;margin-bottom:8px;position:fixed;background-image:url(https://evil.test)"><u>Text</u><a href="tel:+27123456789">Call</a></p>')
  for token in ['text-align:right','color:#790d20','font-size:24px','line-height:1.15','margin-top:4px','margin-bottom:8px','<u>','tel:+27123456789']:self.assertIn(token,value)
  for token in ['position','background-image']:self.assertNotIn(token,value)
 def test_external_images_and_active_content_are_removed(self):
  value=clean_rich_text('<img src="https://evil.test/a.png" onerror="alert(1)"><a href="javascript:alert(1)">Bad</a><script>bad</script>')
  for token in ['https://evil','onerror','javascript:','<script']:self.assertNotIn(token,value)
 def test_internal_images_keep_layout_and_caption(self):
  value=clean_rich_text('<figure data-media-id="4" data-size="50%" data-align="right"><img src="/api/media/4/" alt="Dance"><figcaption>Caption</figcaption></figure>')
  for token in ['data-size="50%"','data-align="right"','/api/media/4/','Caption']:self.assertIn(token,value)

class DocumentAPITests(TestCase):
 def setUp(self):
  self.user=User.objects.create_user(username='document-editor',password='long-test-password')
  self.article=Article.objects.create(title='Document',slug='document',author=self.user)
 def test_foreign_image_is_rejected(self):
  other=Article.objects.create(title='Other',slug='other-doc',author=self.user)
  media=Media.objects.create(article=other,provider='local',key='a.webp',name='a',content_type='image/webp')
  s=ArticleSerializer(self.article,data={'body':f'<img src="/api/media/{media.pk}/">'},partial=True)
  self.assertFalse(s.is_valid())
 def test_own_image_round_trips(self):
  media=Media.objects.create(article=self.article,provider='local',key='a.webp',name='a',content_type='image/webp')
  body=f'<p>Before</p><figure data-media-id="{media.pk}" data-align="left" data-size="50%"><img src="/api/media/{media.pk}/"></figure><p>After</p>'
  s=ArticleSerializer(self.article,data={'body':body},partial=True)
  self.assertTrue(s.is_valid(),s.errors);s.save();self.assertIn('After',s.data['body']);self.assertNotIn('blocks',s.data)
 def test_cover_switch_keeps_one_cover(self):
  images=[Media.objects.create(article=self.article,provider='local',key=f'{i}.webp',name=str(i),content_type='image/webp',is_cover=i==0) for i in range(2)]
  client=APIClient();client.force_authenticate(self.user)
  self.assertEqual(client.post(f'/api/media/{images[1].pk}/cover/').status_code,200)
  self.assertEqual(list(self.article.media.filter(is_cover=True).values_list('pk',flat=True)),[images[1].pk])

 def test_hashtag_filters_published_stories(self):
  from django.core.cache import caches
  caches['public'].clear()
  self.article.status='published';self.article.tags=['Dance'];self.article.save()
  Article.objects.create(title='Different',slug='different-doc',author=self.user,status='published',body='<p>Other content</p>')
  response=APIClient().get('/api/public/stories/?tag=Dance')
  self.assertEqual(response.status_code,200)
  self.assertEqual([item['id'] for item in response.json()],[self.article.pk])


class LegacyDocumentMigrationTests(TestCase):
 def test_conversion_preserves_body_blocks_and_media(self):
  from importlib import import_module
  from types import SimpleNamespace
  from unittest.mock import Mock
  # Exercise the migration's conversion against legacy-shaped records.
  media=SimpleNamespace(id=7,caption='Caption',credit='Photographer',alt='Dancer',is_cover=True)
  article=SimpleNamespace(pk=1,body='<p>Original body</p>',blocks=[{'type':'split','text':'<p>Section text</p>','heading':'Heading','media_id':7,'side':'right'}],media=Mock())
  article.media.filter.return_value=[media]
  model=Mock();model.objects.using.return_value.all.return_value.iterator.return_value=iter([article])
  apps=Mock();apps.get_model.return_value=model
  import_module('publication.migrations.0006_unify_article_document').convert(apps,SimpleNamespace(connection=SimpleNamespace(alias='default')))
  html=model.objects.using.return_value.filter.return_value.update.call_args.kwargs['body']
  self.assertIn('Original body',html);self.assertIn('Section text',html);self.assertIn('Caption',html);self.assertEqual(html.count('<img'),1)

class PublicationImageTests(TestCase):
 def setUp(self):
  from .models import PublicationSettings
  self.user=User.objects.create_user(username='publication-editor',password='long-test-password')
  self.settings=PublicationSettings.objects.create(pk=1,about='<p>About</p>')
  self.client=APIClient();self.client.force_authenticate(self.user)
 def test_upload_insert_save_and_public_download(self):
  from django.test import override_settings
  from django.core.files.uploadedfile import SimpleUploadedFile
  from pathlib import Path
  from tempfile import TemporaryDirectory
  from PIL import Image
  from io import BytesIO
  data=BytesIO();Image.new('RGB',(8,8)).save(data,format='PNG')
  with TemporaryDirectory() as directory,override_settings(BASE_DIR=Path(directory),STORAGE_BACKEND='local'):
   response=self.client.post('/api/upload/',{'publication':'true','file':SimpleUploadedFile('photo.png',data.getvalue(),content_type='image/png')},format='multipart')
   self.assertEqual(response.status_code,201,response.data)
   pk=response.data['id'];item=Media.objects.get(pk=pk)
   self.assertEqual(item.publication_id,1);self.assertIsNone(item.article_id)
   self.assertEqual(APIClient().get(f'/api/public/media/{pk}/').status_code,404)
   self.assertNotIn('media',APIClient().get('/api/settings/').json())
   html=f'<p>Before</p><figure data-media-id="{pk}" data-size="50%" data-align="left"><img src="/api/media/{pk}/" alt="Photo"></figure><p>After</p>'
   response=self.client.patch('/api/settings/',{'about':html},format='json')
   self.assertEqual(response.status_code,200,response.data)
   self.assertIn('After',response.data['about']);self.assertEqual(len(response.data['media']),1)
   from django.core.cache import caches
   caches['public'].clear()
   self.assertEqual(APIClient().get(f'/api/public/media/{pk}/').status_code,200)
   self.assertNotIn('media',APIClient().get('/api/public/settings/').json())
 def test_publication_rejects_article_images(self):
  article=Article.objects.create(title='Private',slug='private-publication-test',author=self.user)
  image=Media.objects.create(article=article,provider='local',key='test.webp',name='test',content_type='image/webp')
  response=self.client.patch('/api/settings/',{'about':f'<img src="/api/media/{image.pk}/">'},format='json')
  self.assertEqual(response.status_code,400)
 def test_publication_image_cannot_become_article_cover(self):
  image=Media.objects.create(publication=self.settings,provider='local',key='test.webp',name='test',content_type='image/webp')
  self.assertEqual(self.client.post(f'/api/media/{image.pk}/cover/').status_code,404)

class PendingImageTests(TestCase):
 def test_pending_article_preview_cannot_be_saved(self):
  user=User.objects.create_user(username='pending-editor',password='long-test-password')
  article=Article.objects.create(title='Pending',slug='pending-image',author=user)
  serializer=ArticleSerializer(article,data={'body':'<p>Text</p><img src="blob:temporary-image">'},partial=True)
  self.assertFalse(serializer.is_valid())
  self.assertIn('Save the document together',str(serializer.errors))
 def test_pending_publication_preview_cannot_be_saved(self):
  from .models import PublicationSettings
  from .api import SettingsSerializer
  settings=PublicationSettings.objects.create(about='<p>About</p>')
  serializer=SettingsSerializer(settings,data={'about':'<img src="blob:temporary-image">'},partial=True)
  self.assertFalse(serializer.is_valid())
  self.assertIn('Save the document together',str(serializer.errors))
