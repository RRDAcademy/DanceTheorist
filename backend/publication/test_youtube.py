from django.test import SimpleTestCase,TestCase
from .youtube import extract_youtube_id
from .rich_text import clean_rich_text
from .api import AppreciatedVideoSerializer
from rest_framework.test import APIClient
from .models import User

class YouTubeValidationTests(SimpleTestCase):
 def test_supported_youtube_urls_and_video_ids(self):
  video_id='dQw4w9WgXcQ'
  for value in [video_id,'https://youtu.be/'+video_id,'https://www.youtube.com/watch?v='+video_id,'https://youtube.com/shorts/'+video_id,'https://www.youtube.com/embed/'+video_id]:
   self.assertEqual(extract_youtube_id(value),video_id)
 def test_non_youtube_hosts_and_malformed_ids_are_rejected(self):
  self.assertIsNone(extract_youtube_id('https://youtube.example/watch?v=dQw4w9WgXcQ'))
  self.assertIsNone(extract_youtube_id('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'))
  self.assertIsNone(extract_youtube_id('https://youtube.com/watch?v=short'))
  self.assertIsNone(extract_youtube_id('javascript:alert(1)'))
 def test_video_marker_is_sanitized_to_id_and_layout_only(self):
  value=clean_rich_text('<figure data-youtube-id="dQw4w9WgXcQ" data-size="50%" data-align="right" onclick="alert(1)"></figure><iframe src="https://evil.example"></iframe>')
  self.assertIn('data-youtube-id="dQw4w9WgXcQ"',value)
  self.assertIn('data-size="50%"',value)
  self.assertNotIn('onclick',value)
  self.assertNotIn('<iframe',value)
  self.assertNotIn('evil.example',value)
 def test_invalid_video_marker_is_removed(self):
  self.assertNotIn('data-youtube-id',clean_rich_text('<figure data-youtube-id="javascript:alert(1)"></figure>'))

class AppreciatedVideoSerializerTests(TestCase):
 def test_serializer_accepts_url_and_stores_only_video_id(self):
  serializer=AppreciatedVideoSerializer(data={'youtube_url':'https://youtu.be/dQw4w9WgXcQ','note':'  Worth watching.  ','status':'published'})
  self.assertTrue(serializer.is_valid(),serializer.errors)
  item=serializer.save()
  self.assertEqual(item.youtube_id,'dQw4w9WgXcQ')
  self.assertEqual(item.note,'Worth watching.')
  self.assertNotIn('youtube_url',serializer.data)
 def test_serializer_rejects_untrusted_url(self):
  serializer=AppreciatedVideoSerializer(data={'youtube_url':'https://youtube.example/embed/dQw4w9WgXcQ','note':'Note','status':'published'})
  self.assertFalse(serializer.is_valid())

 def test_admin_can_manage_and_public_only_sees_published(self):
  user=User.objects.create_user(username='video-editor',password='video-editor-test-password')
  admin=APIClient();admin.force_authenticate(user)
  response=admin.post('/api/appreciated-videos/',{'youtube_url':'https://www.youtube.com/watch?v=dQw4w9WgXcQ','note':'A small note','status':'published'},format='json')
  self.assertEqual(response.status_code,201,response.data)
  self.assertEqual(APIClient().get('/api/public/videos/').json()[0]['youtube_id'],'dQw4w9WgXcQ')
  response=admin.patch('/api/appreciated-videos/'+str(response.data['id'])+'/',{'status':'draft'},format='json')
  self.assertEqual(response.status_code,200,response.data)
  self.assertEqual(APIClient().get('/api/public/videos/').json(),[])
  self.assertEqual(admin.delete('/api/appreciated-videos/'+str(response.data['id'])+'/').status_code,204)
