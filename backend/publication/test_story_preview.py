from types import SimpleNamespace
from django.test import SimpleTestCase
from .story_preview import story_preview

class StoryPreviewTests(SimpleTestCase):
 def preview(self,body='',limit=220):
  return story_preview(SimpleNamespace(body=body),limit)

 def test_opening_comes_from_story(self):
  self.assertEqual(self.preview('<h2>Dance</h2><p>Ideas &amp; education.</p><p>Another paragraph.</p>'),'Dance Ideas & education. Another paragraph...')

 def test_long_opening_stops_at_word_boundary_with_ellipsis(self):
  value=self.preview('<p>First story words and more story words beyond the preview.</p>',limit=25)
  self.assertEqual(value,'First story words and...')

 def test_active_html_is_not_copied_into_preview(self):
  value=self.preview('<p>Real story</p><script>alert(1)</script><style>body{display:none}</style><img src=x onerror=alert(1)>')
  self.assertEqual(value,'Real story...')

 def test_empty_story_has_no_invented_opening(self):
  self.assertEqual(self.preview('<p><br></p>'),'')

 def test_image_captions_do_not_replace_story_opening(self):
  self.assertEqual(self.preview('<figure><img src="/api/media/1/"><figcaption>Photo credit</figcaption></figure><p>Opening paragraph.</p>'),'Opening paragraph...')
