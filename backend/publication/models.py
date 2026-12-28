from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
class User(AbstractUser):
 username=models.CharField(max_length=254,unique=True)
 class Role(models.TextChoices):
  OWNER='owner','Owner'
  ADMIN='admin','Admin'
 role=models.CharField(max_length=10,choices=Role.choices,default=Role.ADMIN)
 title=models.CharField(max_length=30,blank=True)
 middle_name=models.CharField(max_length=150,blank=True)
 phone_country=models.CharField(max_length=2,default='ZA')
 phone_number=models.CharField(max_length=30,blank=True)
 photo_key=models.CharField(max_length=250,blank=True)
 photo_provider=models.CharField(max_length=20,blank=True)
 photo_preview=models.TextField(blank=True)
 def get_full_name(self):
  return ' '.join(part.strip() for part in [self.title,self.first_name,self.middle_name,self.last_name] if part.strip()) or self.username
 def photo_url(self):
  return f'/api/authors/{self.pk}/photo/?v={self.photo_key}' if self.photo_key else ''

class AccountInvitation(models.Model):
 email=models.EmailField()
 role=models.CharField(max_length=10,choices=User.Role.choices)
 token_hash=models.CharField(max_length=64,unique=True)
 invited_by=models.ForeignKey(User,on_delete=models.CASCADE,related_name='sent_invitations')
 created_at=models.DateTimeField(auto_now_add=True)
 expires_at=models.DateTimeField()
 accepted_at=models.DateTimeField(null=True,blank=True)
 revoked_at=models.DateTimeField(null=True,blank=True)
 class Meta:
  indexes=[models.Index(fields=['email','expires_at'],name='invitation_email_exp_idx')]
class Category(models.Model):
 name=models.CharField(max_length=100,unique=True)
 slug=models.SlugField(unique=True)
class Article(models.Model):
 title=models.CharField(max_length=250)
 slug=models.SlugField(unique=True,max_length=250)
 body=models.TextField(blank=True)
 references=models.TextField(blank=True)
 category=models.ForeignKey(Category,on_delete=models.PROTECT,null=True,blank=True)
 tags=models.JSONField(default=list,blank=True)
 status=models.CharField(max_length=12,choices=[('draft','Draft'),('published','Published'),('archived','Archived')],default='draft')
 author=models.ForeignKey(User,on_delete=models.PROTECT)
 published_at=models.DateTimeField(null=True,blank=True)
 updated_at=models.DateTimeField(auto_now=True)
 created_at=models.DateTimeField(auto_now_add=True)
 class Meta: ordering=['-created_at']

class DraftReviewLink(models.Model):
 article=models.OneToOneField(Article,on_delete=models.CASCADE,related_name='review_link')
 token_hash=models.CharField(max_length=64,unique=True)
 created_at=models.DateTimeField(auto_now_add=True)
 expires_at=models.DateTimeField()

class AppreciatedVideo(models.Model):
 youtube_id=models.CharField(max_length=11)
 note=models.CharField(max_length=600)
 status=models.CharField(max_length=12,choices=[('draft','Draft'),('published','Published')],default='draft')
 created_at=models.DateTimeField(auto_now_add=True)
 updated_at=models.DateTimeField(auto_now=True)
 class Meta: ordering=['-created_at']

class PublicationSettings(models.Model):
 about=models.TextField(blank=True)
 contact_email=models.EmailField(blank=True)

class Media(models.Model):
 article=models.ForeignKey(Article,on_delete=models.CASCADE,related_name='media',null=True,blank=True)
 publication=models.ForeignKey(PublicationSettings,on_delete=models.CASCADE,related_name='media',null=True,blank=True)
 provider=models.CharField(max_length=30)
 key=models.CharField(max_length=300)
 name=models.CharField(max_length=250)
 content_type=models.CharField(max_length=100)
 preview=models.TextField(blank=True)
 alt=models.CharField(max_length=300,blank=True)
 caption=models.CharField(max_length=500,blank=True)
 credit=models.CharField(max_length=300,blank=True)
 is_cover=models.BooleanField(default=False)

 class Meta:
  constraints=[models.CheckConstraint(condition=(models.Q(article__isnull=False,publication__isnull=True)|models.Q(article__isnull=True,publication__isnull=False)),name='media_has_one_parent')]

class StoryReaction(models.Model):
 article=models.ForeignKey(Article,on_delete=models.CASCADE,related_name='reactions')
 visitor_hash=models.CharField(max_length=64)
 value=models.CharField(max_length=7,choices=[('like','Like'),('dislike','Dislike')])
 updated_at=models.DateTimeField(auto_now=True)
 class Meta:
  constraints=[models.UniqueConstraint(fields=['article','visitor_hash'],name='unique_story_visitor_reaction')]
  indexes=[models.Index(fields=['article','value'],name='storyreact_article_value_idx')]

class StoryComment(models.Model):
 article=models.ForeignKey(Article,on_delete=models.CASCADE,related_name='comments')
 visitor_hash=models.CharField(max_length=64,db_index=True)
 name=models.CharField(max_length=80,blank=True)
 body=models.CharField(max_length=2000)
 created_at=models.DateTimeField(auto_now_add=True)
 class Meta:
  ordering=['created_at']
  indexes=[models.Index(fields=['article','created_at'],name='storycomment_article_time_idx')]
