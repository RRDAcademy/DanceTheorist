"""Exercise the deployed-cache adapter without platform credentials or live data."""
import copy
from unittest.mock import patch
from django.test import SimpleTestCase,TestCase,override_settings
from django.core.cache import caches
from rest_framework.test import APIClient
from .public_cache import cached_public,invalidate_public

class FakeRuntimeCache:
 entries={}
 now=0
 def __init__(self,*,namespace,strict):
  assert strict is True
  self.namespace=namespace
 def get(self,key):
  item=self.entries.get((self.namespace,key))
  if item is None or item['expires']<=self.now:return None
  return copy.deepcopy(item['value'])
 def set(self,key,value,options):
  import json
  # The real service accepts JSON, not arbitrary Python objects or pickle.
  value=json.loads(json.dumps(value))
  self.entries[(self.namespace,key)]={'value':value,'tags':options.get('tags',[]),'expires':self.now+options['ttl']}
 def expire_tag(self,tag):
  self.entries={key:item for key,item in self.entries.items() if tag not in item['tags']}
  type(self).entries=self.entries

@override_settings(PUBLIC_CACHE_MODE='vercel',PUBLIC_CACHE_NAMESPACE='dance-test:backend:public:v3')
class VercelCacheTests(SimpleTestCase):
 def setUp(self):
  FakeRuntimeCache.entries={};FakeRuntimeCache.now=0
  self.patcher=patch('publication.runtime_cache.RuntimeCache',FakeRuntimeCache)
  self.patcher.start();self.addCleanup(self.patcher.stop)

 @override_settings(PUBLIC_CACHE_MODE='off',CACHES={'public':{'BACKEND':'django.core.cache.backends.dummy.DummyCache'}})
 def test_disabled_cache_does_not_retry_loader_errors(self):
  from django.http import Http404
  calls=[]
  def load():calls.append(1);raise Http404
  with self.assertRaises(Http404):cached_public('missing',load)
  self.assertEqual(len(calls),1)

 def test_cache_hit_across_adapter_instances(self):
  calls=[]
  def load():calls.append(1);return {'title':'Dance','body':'<p>Story</p>'}
  self.assertEqual(cached_public('article:1',load),cached_public('article:1',load))
  self.assertEqual(len(calls),1)
  self.assertTrue(all(item['tags']==['dance-test:backend:public:v3:published'] for item in FakeRuntimeCache.entries.values()))

 def test_binary_and_media_values_round_trip_as_json(self):
  for key,value in [('photo',b'\x00\xffphoto'),('media',{'data':b'\x00\xfffile','type':'image/webp','key':'cover.webp'}),('categories',[{'name':'Dancé & movement'}])]:
   with self.subTest(key=key):
    self.assertEqual(cached_public(key,lambda:value),value)
    self.assertEqual(cached_public(key,lambda:self.fail('Unexpected cache miss')),value)

 def test_oversized_items_are_served_but_not_cached(self):
  value={'body':'x'*2_000_000}
  calls=[]
  def load():calls.append(1);return value
  self.assertEqual(cached_public('large',load),value)
  self.assertEqual(cached_public('large',load),value)
  self.assertEqual(len(calls),2)
  self.assertEqual(len(FakeRuntimeCache.entries),1) # Only generation metadata.

 def test_global_tag_invalidation_removes_generation_and_content(self):
  cached_public('article:1',lambda:{'title':'Old'})
  invalidate_public()
  self.assertEqual(FakeRuntimeCache.entries,{})
  self.assertEqual(cached_public('article:1',lambda:{'title':'New'}),{'title':'New'})

 def test_other_project_namespaces_are_not_invalidated(self):
  cached_public('article:1',lambda:'Project A')
  with override_settings(PUBLIC_CACHE_NAMESPACE='dance-test:other-project:public:v3'):
   cached_public('article:1',lambda:'Project B')
  invalidate_public()
  with override_settings(PUBLIC_CACHE_NAMESPACE='dance-test:other-project:public:v3'):
   self.assertEqual(cached_public('article:1',lambda:self.fail('Other project purged')),'Project B')

 def test_in_flight_old_load_cannot_resurrect_purged_content(self):
  def old_load():
   invalidate_public() # Simulate a committed edit during a slow cache miss.
   return 'Old content already being read'
  self.assertEqual(cached_public('article:1',old_load),'Old content already being read')
  self.assertEqual(cached_public('article:1',lambda:'Current content'),'Current content')

 def test_evicted_generation_does_not_reuse_orphaned_entries(self):
  cached_public('article:1',lambda:'Old')
  del FakeRuntimeCache.entries[('dance-test:backend:public:v3','generation')]
  self.assertEqual(cached_public('article:1',lambda:'Fresh'),'Fresh')

 def test_expiration_reloads_content(self):
  cached_public('article:1',lambda:'Old')
  FakeRuntimeCache.now=61
  self.assertEqual(cached_public('article:1',lambda:'New'),'New')

 def test_unavailable_or_exhausted_cache_reads_current_data(self):
  with patch.object(FakeRuntimeCache,'get',side_effect=OSError('Cache unavailable')),self.assertLogs('publication.public_cache',level='ERROR'):
   self.assertEqual(cached_public('article:1',lambda:'Fresh database result'),'Fresh database result')

 def test_failed_content_write_still_returns_fresh_data(self):
  cached_public('warm-generation',lambda:'warm')
  with patch.object(FakeRuntimeCache,'set',side_effect=OSError('Cache quota exhausted')),self.assertLogs('publication.public_cache',level='ERROR'):
   self.assertEqual(cached_public('new-article',lambda:'Fresh result'),'Fresh result')

 def test_failed_purge_does_not_report_a_successful_refresh(self):
  from rest_framework.exceptions import APIException
  with patch.object(FakeRuntimeCache,'expire_tag',side_effect=OSError('Unavailable')),self.assertLogs('publication.public_cache',level='ERROR'):
   with self.assertRaises(APIException) as error:invalidate_public()
  self.assertEqual(error.exception.status_code,503)

 def test_real_sdk_fails_closed_when_platform_context_is_missing(self):
  from vercel.cache import RuntimeCache,RuntimeCacheError
  # strict=True is important: the SDK normally falls back to worker memory.
  with patch.dict('os.environ',{'RUNTIME_CACHE_ENDPOINT':'','RUNTIME_CACHE_HEADERS':''}):
   with self.assertRaises(RuntimeCacheError):RuntimeCache(namespace='offline-test',strict=True).get('missing')

@override_settings(PUBLIC_CACHE_MODE='vercel',PUBLIC_CACHE_NAMESPACE='dance-test:integration:public:v3')
class VercelCacheAPITests(TestCase):
 def setUp(self):
  from .models import User,Article
  FakeRuntimeCache.entries={};FakeRuntimeCache.now=0
  caches['default'].clear()
  self.patcher=patch('publication.runtime_cache.RuntimeCache',FakeRuntimeCache)
  self.patcher.start();self.addCleanup(self.patcher.stop)
  self.author=User.objects.create(username='vercel-author')
  self.article=Article.objects.create(title='Published',slug='vercel-published',body='<p>Story</p>',author=self.author,status='published')
  self.client=APIClient()

 def test_cache_hit_avoids_article_queries_and_unpublish_invalidates(self):
  url=f'/api/public/articles/{self.article.pk}/'
  self.assertEqual(self.client.get(url).status_code,200)
  with self.assertNumQueries(0):self.assertEqual(self.client.get(url).status_code,200)
  with self.captureOnCommitCallbacks(execute=True):
   self.article.status='draft';self.article.save()
  self.assertEqual(self.client.get(url).status_code,404)

 def test_profile_and_media_cache_cannot_clear_security_controls(self):
  caches['default'].set('login-attempts',9,timeout=600)
  cached_public('article:1',lambda:'Published')
  invalidate_public()
  self.assertEqual(caches['default'].get('login-attempts'),9)

 def test_controls_do_not_depend_on_runtime_cache_availability(self):
  with patch.object(FakeRuntimeCache,'get',side_effect=OSError('Unavailable')),self.assertLogs('publication.public_cache',level='ERROR'):
   self.assertEqual(self.client.get(f'/api/public/articles/{self.article.pk}/').status_code,200)
