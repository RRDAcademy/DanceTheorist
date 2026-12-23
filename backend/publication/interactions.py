import hashlib
import re
import uuid

import bleach
from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import Article, StoryComment, StoryReaction
from .public_api import PublicThrottle
from .security import ActiveEditor


@api_view(['GET'])
@permission_classes([ActiveEditor])
def admin_reactions(request, article_id):
    article = get_object_or_404(Article, pk=article_id)
    totals = article.reactions.aggregate(
        likes=Count('id', filter=Q(value='like')),
        dislikes=Count('id', filter=Q(value='dislike')),
    )
    return Response({'likes': totals['likes'], 'dislikes': totals['dislikes']})


class InteractionThrottle(AnonRateThrottle):
    scope = 'interaction'


class CommentThrottle(AnonRateThrottle):
    scope = 'comment'

    def allow_request(self, request, view):
        if request.method != 'POST':
            return True
        return super().allow_request(request, view)


def clean_visitor_token(value):
    if not isinstance(value, str) or len(value) > 80:
        raise ValidationError({'visitor': 'Refresh the page and try again.'})
    try:
        normalized = str(uuid.UUID(value))
    except (ValueError, AttributeError, TypeError):
        raise ValidationError({'visitor': 'Refresh the page and try again.'}) from None
    return hashlib.sha256(normalized.encode('ascii')).hexdigest()


def counts(article, visitor_hash=None):
    totals = article.reactions.aggregate(
        likes=Count('id', filter=Q(value='like')),
        dislikes=Count('id', filter=Q(value='dislike')),
    )
    selected = None
    if visitor_hash:
        selected = StoryReaction.objects.filter(article=article, visitor_hash=visitor_hash).values_list('value', flat=True).first()
    return {'likes': totals['likes'], 'dislikes': totals['dislikes'], 'reaction': selected}


@api_view(['GET', 'POST'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicThrottle, InteractionThrottle])
def reactions(request, article_id):
    article = get_object_or_404(Article, pk=article_id, status='published')
    if request.method == 'GET':
        token = request.query_params.get('visitor')
        visitor_hash = clean_visitor_token(token) if token else None
        return Response(counts(article, visitor_hash))

    visitor_hash = clean_visitor_token(request.data.get('visitor'))
    value = request.data.get('reaction')
    if value not in ('like', 'dislike'):
        raise ValidationError({'reaction': 'Choose like or dislike.'})
    with transaction.atomic():
        Article.objects.select_for_update().get(pk=article.pk)
        current = StoryReaction.objects.filter(article=article, visitor_hash=visitor_hash).first()
        if current and current.value == value:
            current.delete()
        elif current:
            current.value = value
            current.save(update_fields=['value', 'updated_at'])
        else:
            StoryReaction.objects.create(article=article, visitor_hash=visitor_hash, value=value)
    return Response(counts(article, visitor_hash))


@api_view(['GET', 'POST'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicThrottle, InteractionThrottle, CommentThrottle])
def comments(request, article_id):
    article = get_object_or_404(Article, pk=article_id, status='published')
    if request.method == 'GET':
        total = article.comments.count()
        values = article.comments.order_by('-created_at', '-id').values('id', 'name', 'body', 'created_at')[:100]
        return Response({'comments': list(values), 'total': total, 'has_more': total > 100})

    from .turnstile import verify_turnstile
    if not verify_turnstile(request, request.data.get('turnstile_token'), 'comment_submit'):
        raise ValidationError({'detail': 'Complete the verification and try again.'})
    visitor_hash = clean_visitor_token(request.data.get('visitor'))
    raw_body = request.data.get('body')
    raw_name = request.data.get('name', '')
    if not isinstance(raw_body, str) or len(raw_body) > 10000:
        raise ValidationError({'body': 'Write a comment of up to 2,000 characters.'})
    if not isinstance(raw_name, str) or len(raw_name) > 300:
        raise ValidationError({'name': 'Use a name of up to 80 characters.'})
    body = bleach.clean(raw_body, tags=[], attributes={}, strip=True)
    body = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', body).strip()
    name = bleach.clean(raw_name, tags=[], attributes={}, strip=True)
    name = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', name).strip()[:80]
    if not body or len(body) > 2000:
        raise ValidationError({'body': 'Write a comment of 1 to 2,000 characters.'})
    with transaction.atomic():
        Article.objects.select_for_update().get(pk=article.pk, status='published')
        if StoryComment.objects.filter(article=article, visitor_hash=visitor_hash).count() >= 3:
            raise ValidationError({'detail': 'You have reached the limit of three comments on this story from this browser.'})
        item = StoryComment.objects.create(article=article, visitor_hash=visitor_hash, name=name, body=body)
    return Response({'id': item.pk, 'name': item.name, 'body': item.body, 'created_at': item.created_at}, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([ActiveEditor])
def admin_comments(request):
    queryset = StoryComment.objects.select_related('article').order_by('-created_at')
    article_id = request.query_params.get('article')
    if article_id:
        if not article_id.isdigit() or int(article_id) < 1:
            raise ValidationError({'article': 'Choose a valid story.'})
        queryset = queryset.filter(article_id=int(article_id))
    values = queryset.values(
        'id', 'name', 'body', 'created_at', 'article_id', 'article__title', 'article__slug', 'article__status'
    )[:500]
    return Response(list(values))


@api_view(['DELETE'])
@permission_classes([ActiveEditor])
def delete_comment(request, comment_id):
    item = get_object_or_404(StoryComment.objects.select_related('article'), pk=comment_id)
    item.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
