"""Authenticated controls for private, time-limited draft review links."""
import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status

from .models import Article, DraftReviewLink
from .security import ActiveEditor


@api_view(['GET', 'POST', 'DELETE'])
@permission_classes([ActiveEditor])
def draft_review_link(request, article_id):
 article=get_object_or_404(Article,pk=article_id)
 if request.method=='GET':
  link=DraftReviewLink.objects.filter(article=article,expires_at__gt=timezone.now()).first()
  return Response({'active':bool(link),'expires_at':link.expires_at if link else None})
 if request.method=='DELETE':
  DraftReviewLink.objects.filter(article=article).delete()
  return Response(status=status.HTTP_204_NO_CONTENT)
 if article.status!='draft':
  return Response({'detail':'Review links can only be created for drafts.'},status=status.HTTP_409_CONFLICT)
 token=secrets.token_urlsafe(32)
 expires_at=timezone.now()+timedelta(hours=24)
 DraftReviewLink.objects.update_or_create(
  article=article,
  defaults={'token_hash':hashlib.sha256(token.encode()).hexdigest(),'expires_at':expires_at},
 )
 url=settings.PUBLIC_SITE_URL+'/review/'+token
 return Response({'url':url,'expires_at':expires_at},status=status.HTTP_201_CREATED)
