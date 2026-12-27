from django.db import transaction
from django.db.models.signals import pre_save,post_save,pre_delete,post_delete
from django.dispatch import receiver
from .models import Article,Category,Media,PublicationSettings,User
from .cache_revalidation import refresh_public_content

PUBLIC='published'

def article_tags(article):
 return {'stories:list',f'story:{article.pk}','story-slugs'}

def schedule_refresh(tags):
 tags=set(tags)
 if not tags:return
 connection=transaction.get_connection()
 for _savepoints,callback,_robust in connection.run_on_commit:
  pending=getattr(callback,'_public_refresh_tags',None)
  if pending is not None:
   pending.update(tags)
   return
 pending=set(tags)
 def flush():refresh_public_content(tuple(sorted(pending)))
 flush._public_refresh_tags=pending
 transaction.on_commit(flush)

@receiver(pre_save,sender=Article)
def remember_public_article(sender,instance,**kwargs):
 instance._public_cache_previous=None
 if instance.pk:
  instance._public_cache_previous=sender.objects.filter(pk=instance.pk).values('status','slug','title','body','category_id','tags','published_at','author_id').first()

@receiver(pre_delete,sender=Article)
def remember_article_media(sender,instance,**kwargs):
 instance._public_cache_media_ids=list(instance.media.values_list('pk',flat=True))

@receiver(post_save,sender=Article)
def article_saved(sender,instance,created,**kwargs):
 previous=getattr(instance,'_public_cache_previous',None)
 was_public=bool(previous and previous['status']==PUBLIC)
 is_public=instance.status==PUBLIC
 if not (was_public or is_public):return
 current={'status':instance.status,'slug':instance.slug,'title':instance.title,'body':instance.body,'category_id':instance.category_id,'tags':instance.tags,'published_at':instance.published_at,'author_id':instance.author_id}
 if previous and previous==current:return
 schedule_refresh(article_tags(instance))

@receiver(post_delete,sender=Article)
def article_deleted(sender,instance,**kwargs):
 if instance.status!=PUBLIC:return
 tags=article_tags(instance)
 tags.update(f'media:{pk}' for pk in getattr(instance,'_public_cache_media_ids',()))
 schedule_refresh(tags)

def related_article_tags(article_id):
 try:article=Article.objects.only('pk','status','slug').get(pk=article_id)
 except Article.DoesNotExist:return set()
 return article_tags(article) if article.status==PUBLIC else set()

@receiver(post_save,sender=Media)
@receiver(post_delete,sender=Media)
def media_changed(sender,instance,**kwargs):
 tags={f'media:{instance.pk}'}
 if instance.article_id:tags.update(related_article_tags(instance.article_id))
 elif instance.publication_id:tags.add('publication')
 if len(tags)>1 or instance.publication_id:schedule_refresh(tags)

def category_tags(category):
 tags={'categories:list','stories:list'}
 for article in Article.objects.filter(status=PUBLIC,category_id=category.pk).only('pk','slug'):
  tags.update(article_tags(article))
 return tags

@receiver(post_save,sender=Category)
@receiver(post_delete,sender=Category)
def category_changed(sender,instance,**kwargs):schedule_refresh(category_tags(instance))

@receiver(post_save,sender=PublicationSettings)
@receiver(post_delete,sender=PublicationSettings)
def publication_changed(sender,instance,**kwargs):
 tags={'publication'}
 if instance.pk:
  tags.update(f'media:{pk}' for pk in instance.media.values_list('pk',flat=True))
 schedule_refresh(tags)

@receiver(post_save,sender=User)
@receiver(post_delete,sender=User)
def public_author_changed(sender,instance,**kwargs):
 if kwargs.get('update_fields') and set(kwargs['update_fields'])<={'last_login'}:return
 tags={f'author:{instance.pk}','stories:list'}
 for article in Article.objects.filter(status=PUBLIC,author_id=instance.pk).only('pk','slug'):
  tags.update(article_tags(article))
 schedule_refresh(tags)
