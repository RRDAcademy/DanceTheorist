from django.db import transaction
from django.db.models.signals import post_save,post_delete
from django.dispatch import receiver
from .models import Article,Category,Media,PublicationSettings,User
from .public_cache import invalidate_public

@receiver(post_save,sender=Article)
@receiver(post_delete,sender=Article)
@receiver(post_save,sender=Category)
@receiver(post_delete,sender=Category)
@receiver(post_save,sender=Media)
@receiver(post_delete,sender=Media)
@receiver(post_save,sender=PublicationSettings)
@receiver(post_delete,sender=PublicationSettings)
@receiver(post_save,sender=User)
@receiver(post_delete,sender=User)
def content_changed(sender,**kwargs):
 if sender is User and kwargs.get('update_fields') and set(kwargs['update_fields'])<={'last_login'}:return
 transaction.on_commit(invalidate_public)
