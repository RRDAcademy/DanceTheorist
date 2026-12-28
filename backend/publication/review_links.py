"""Authenticated controls for private, time-limited draft review links."""
import hashlib
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status

from .models import Article, DraftReviewLink
from .review_tokens import token_for_link
from .security import ActiveEditor


@api_view(['GET', 'POST', 'DELETE'])
@permission_classes([ActiveEditor])
def draft_review_link(request, article_id):
 article=get_object_or_404(Article,pk=article_id)
 if request.method=='GET':
  link=DraftReviewLink.objects.filter(article=article,expires_at__gt=timezone.now()).first()
  return Response({'active':bool(link),'expires_at':link.expires_at if link else None,'url':settings.PUBLIC_SITE_URL+'/review/'+token_for_link(link) if link else None})
 if request.method=='DELETE':
  DraftReviewLink.objects.filter(article=article).delete()
  return Response(status=status.HTTP_204_NO_CONTENT)
 if article.status!='draft':
  return Response({'detail':'Review links can only be created for drafts.'},status=status.HTTP_409_CONFLICT)
 with transaction.atomic():
  article=Article.objects.select_for_update().get(pk=article.pk)
  if article.status!='draft':
   return Response({'detail':'Review links can only be created for drafts.'},status=status.HTTP_409_CONFLICT)
  now=timezone.now()
  link=DraftReviewLink.objects.filter(article=article).first()
  if link and link.expires_at>now:
   token=token_for_link(link)
   return Response({'url':settings.PUBLIC_SITE_URL+'/review/'+token,'expires_at':link.expires_at},status=status.HTTP_200_OK)
  if link:
   link.expires_at=now+timedelta(hours=24)
   token=token_for_link(link)
   link.token_hash=hashlib.sha256(token.encode()).hexdigest()
   link.save(update_fields=['expires_at','token_hash'])
  else:
   link=DraftReviewLink.objects.create(article=article,token_hash=hashlib.sha256(f'pending:{article.pk}:{now.isoformat()}'.encode()).hexdigest(),expires_at=now+timedelta(hours=24))
   token=token_for_link(link)
   link.token_hash=hashlib.sha256(token.encode()).hexdigest()
   link.save(update_fields=['token_hash'])
  expires_at=link.expires_at
 url=settings.PUBLIC_SITE_URL+'/review/'+token
 return Response({'url':url,'expires_at':expires_at},status=status.HTTP_201_CREATED)
