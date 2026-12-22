from types import SimpleNamespace
from django.test import SimpleTestCase
from .story_preview import story_preview

class StoryPreviewTests(SimpleTestCase):
 def preview(self,body='',blocks=None,limit=220):
  return story_preview(SimpleNamespace(body=body,blocks=blocks or []),limit)

 def test_opening_comes_from_story_not_editorial_excerpt(self):
  self.assertEqual(self.preview('<h2>Dance</h2><p>Ideas &amp; education.</p><p>Another paragraph.</p>'),'Dance Ideas & education. Another paragraph...')

 def test_long_opening_stops_at_word_boundary_with_ellipsis(self):
  value=self.preview('<p>First story words and more story words beyond the preview.</p>',limit=25)
  self.assertEqual(value,'First story words and...')

 def test_text_layout_matches_the_article_layout_instead_of_old_body(self):
  value=self.preview('<p>Old body</p>',[
   {'type':'image','text':'','media_id':1},
   {'type':'text','heading':'Opening section','text':'<p>Current <strong>story</strong>.</p>'},
  ])
  self.assertEqual(value,'Opening section Current story...')
  self.assertNotIn('Old body',value)

 def test_image_only_and_empty_sections_keep_body_opening(self):
  self.assertEqual(self.preview('<p>Actual story</p>',[
   {'type':'image','text':''},{'type':'split','text':'<p>&nbsp;<br></p>'},
  ]),'Actual story...')

 def test_quote_text_stays_literal(self):
  self.assertEqual(self.preview(blocks=[{'type':'quote','text':'Dance < art > labels','heading':'Jane'}]),'Dance < art > labels Jane...')

 def test_active_html_is_not_copied_into_preview(self):
  value=self.preview('<p>Real story</p><script>alert(1)</script><style>body{display:none}</style><img src=x onerror=alert(1)>')
  self.assertEqual(value,'Real story...')

 def test_empty_story_has_no_invented_opening(self):
  self.assertEqual(self.preview('<p><br></p>'),'')
