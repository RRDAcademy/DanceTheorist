from django.apps import AppConfig

class PublicationConfig(AppConfig):
 name='publication'
 def ready(self):
  from . import signals  # noqa: F401
