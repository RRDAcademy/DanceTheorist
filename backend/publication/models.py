from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
class User(AbstractUser):
 class Role(models.TextChoices):
  OWNER='owner','Owner'
  ADMIN='admin','Admin'
 role=models.CharField(max_length=10,choices=Role.choices,default=Role.ADMIN)
class Category(models.Model):
 name=models.CharField(max_length=100,unique=True)
 slug=models.SlugField(unique=True)
class Article(models.Model):
 title=models.CharField(max_length=250)
 slug=models.SlugField(unique=True,max_length=250)
 excerpt=models.TextField(blank=True)
 body=models.TextField(blank=True)
 blocks=models.JSONField(default=list,blank=True)
 references=models.TextField(blank=True)
 category=models.ForeignKey(Category,on_delete=models.PROTECT,null=True,blank=True)
 tags=models.JSONField(default=list,blank=True)
 weekly_column=models.BooleanField(default=False)
 status=models.CharField(max_length=12,choices=[('draft','Draft'),('published','Published'),('archived','Archived')],default='draft')
 author=models.ForeignKey(User,on_delete=models.PROTECT)
 published_at=models.DateTimeField(null=True,blank=True)
 updated_at=models.DateTimeField(auto_now=True)
 created_at=models.DateTimeField(auto_now_add=True)
 class Meta: ordering=['-created_at']
class PublicationSettings(models.Model):
 about=models.TextField(blank=True)
 contact_email=models.EmailField(blank=True)

class Media(models.Model):
 article=models.ForeignKey(Article,on_delete=models.CASCADE,related_name='media')
 provider=models.CharField(max_length=30)
 key=models.CharField(max_length=300)
 name=models.CharField(max_length=250)
 content_type=models.CharField(max_length=100)
 alt=models.CharField(max_length=300,blank=True)
 caption=models.CharField(max_length=500,blank=True)
 credit=models.CharField(max_length=300,blank=True)
 is_cover=models.BooleanField(default=False)
