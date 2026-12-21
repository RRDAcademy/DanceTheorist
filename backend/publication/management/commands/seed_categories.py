from django.core.management.base import BaseCommand
from django.utils.text import slugify
from publication.models import Category
class Command(BaseCommand):
 help='Create the agreed publication sections without sample articles'
 def handle(self,*args,**kwargs):
  for name in ['Dance & Sport','Academic Writing','Everyday Encounters','Essays & Reflections']:
   Category.objects.get_or_create(slug=slugify(name),defaults={'name':name})
  self.stdout.write('Publication categories ready')
