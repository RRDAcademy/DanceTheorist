"""Owner invitations, password recovery, and public contact submission."""
import hashlib
import html
import logging
import re
import secrets
from datetime import timedelta
from urllib.parse import quote
import bleach
from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.http import Http404
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import permissions, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .email_delivery import EmailDeliveryError, send_email
from .models import AccountInvitation, PublicationSettings, User
from .public_api import PublicThrottle
from .security import ActiveEditor
from .turnstile import verify_turnstile
logger = logging.getLogger(__name__)


class PublicFormThrottle(AnonRateThrottle):
    scope = 'public_form'


class ContactThrottle(AnonRateThrottle):
    scope = 'contact'


def token_digest(token):
    return hashlib.sha256(token.encode('utf-8')).hexdigest()


def send_template(to, subject, title, message, link, button, extra=None):
    from django.utils.html import escape
    safe_title, safe_message, safe_link = escape(title), escape(message), escape(link)
    extra_html = '<p>' + escape(extra) + '</p>' if extra else ''
    text = f'{title}\n\n{message}\n\n{link}' + (f'\n\n{extra}' if extra else '')
    body = ('<main style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#242126">'
            f'<h1>{safe_title}</h1><p>{safe_message}</p>{extra_html}'
            f'<p><a href="{safe_link}">{escape(button)}</a></p>'
            '<p>If you did not expect this email, you can ignore it.</p></main>')
    send_email(to=to, subject=subject, text=text, html=body)


def invite_email(invitation, raw_token):
    if not settings.ADMIN_URL:
        raise EmailDeliveryError('Admin URL is not configured.')
    base = settings.ADMIN_URL.rstrip('/')
    link = base + '/accept-invite?token=' + quote(raw_token, safe='')
    send_template(
        invitation.email,
        'You are invited to DanceTheorist',
        'Complete your DanceTheorist account',
        f'An owner invited you to join DanceTheorist as an {invitation.get_role_display()}.',
        link,
        'Accept invitation',
        f'This invitation expires on {timezone.localtime(invitation.expires_at).strftime("%d/%m/%Y at %H:%M")} Africa/Johannesburg.',
    )


def invitation_for_token(raw_token, lock=False):
    if not isinstance(raw_token, str) or len(raw_token) > 200:
        return None
    query = AccountInvitation.objects
    if lock:
        query = query.select_for_update()
    try:
        item = query.get(token_hash=token_digest(raw_token), accepted_at__isnull=True, revoked_at__isnull=True)
    except AccountInvitation.DoesNotExist:
        return None
    return item if item.expires_at > timezone.now() else None


@api_view(['GET', 'POST'])
@permission_classes([ActiveEditor])
def invitations(request):
    if request.user.role != 'owner':
        return Response(status=403)
    if request.method == 'GET':
        rows = AccountInvitation.objects.order_by('-created_at')[:200]
        now = timezone.now()
        return Response([{
            'id': item.pk, 'email': item.email, 'role': item.role,
            'created_at': item.created_at, 'expires_at': item.expires_at,
            'status': 'Accepted' if item.accepted_at else 'Revoked' if item.revoked_at else 'Expired' if item.expires_at <= now else 'Pending',
        } for item in rows])

    email = request.data.get('email')
    role = request.data.get('role')
    if not isinstance(email, str) or len(email.strip()) > 254 or not isinstance(role, str) or role not in User.Role.values:
        return Response({'detail': 'Enter a valid email address and role.'}, status=400)
    email = email.strip().casefold()
    try:
        validate_email(email)
    except ValidationError:
        return Response({'detail': 'Enter a valid email address.'}, status=400)
    if User.objects.filter(email__iexact=email).exists():
        return Response({'detail': 'An account already uses that email address.'}, status=400)
    if User.objects.filter(username__iexact=email).exists():
        return Response({'detail': 'This email conflicts with an existing username. Contact the owner.'}, status=400)

    raw_token = secrets.token_urlsafe(32)
    now = timezone.now()
    with transaction.atomic():
        User.objects.select_for_update().get(pk=request.user.pk)
        pending = AccountInvitation.objects.select_for_update().filter(
            email__iexact=email, accepted_at__isnull=True, revoked_at__isnull=True, expires_at__gt=now,
        ).first()
        if pending:
            pending.role = role
            pending.token_hash = token_digest(raw_token)
            pending.expires_at = now + timedelta(days=7)
            pending.invited_by = request.user
            pending.save(update_fields=['role', 'token_hash', 'expires_at', 'invited_by'])
            invitation = pending
        else:
            invitation = AccountInvitation.objects.create(
                email=email, role=role, token_hash=token_digest(raw_token), invited_by=request.user,
                expires_at=now + timedelta(days=7),
            )
    try:
        invite_email(invitation, raw_token)
    except EmailDeliveryError:
        return Response({'detail': 'The invitation could not be emailed. Check Resend configuration and try again.'}, status=503)
    return Response({'id': invitation.pk, 'email': invitation.email, 'role': invitation.role, 'expires_at': invitation.expires_at}, status=201)


@api_view(['POST'])
@permission_classes([ActiveEditor])
def resend_invitation(request, invitation_id):
    if request.user.role != 'owner':
        return Response(status=403)
    with transaction.atomic():
        try:
            item = AccountInvitation.objects.select_for_update().get(pk=invitation_id, accepted_at__isnull=True, revoked_at__isnull=True)
        except AccountInvitation.DoesNotExist:
            raise Http404
        raw_token = secrets.token_urlsafe(32)
        item.token_hash = token_digest(raw_token)
        item.expires_at = timezone.now() + timedelta(days=7)
        item.invited_by = request.user
        item.save(update_fields=['token_hash', 'expires_at', 'invited_by'])
    try:
        invite_email(item, raw_token)
    except EmailDeliveryError:
        return Response({'detail': 'The invitation could not be emailed. Check Resend configuration and try again.'}, status=503)
    return Response({'ok': True})


@api_view(['DELETE'])
@permission_classes([ActiveEditor])
def revoke_invitation(request, invitation_id):
    if request.user.role != 'owner':
        return Response(status=403)
    updated = AccountInvitation.objects.filter(pk=invitation_id, accepted_at__isnull=True, revoked_at__isnull=True).update(revoked_at=timezone.now())
    if not updated:
        raise Http404
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicThrottle])
def invitation_details(request):
    item = invitation_for_token(request.query_params.get('token'))
    if not item:
        raise Http404
    return Response({'email': item.email, 'role': item.role})


@api_view(['POST'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicFormThrottle])
def accept_invitation(request):
    if not verify_turnstile(request, request.data.get('turnstile_token'), 'invite_accept'):
        return Response({'detail': 'Complete the verification and try again.'}, status=400)
    token = request.data.get('token')
    first_name = request.data.get('first_name', '')
    last_name = request.data.get('last_name', '')
    password = request.data.get('password')
    confirm = request.data.get('confirm_password')
    if not all(isinstance(value, str) for value in (first_name, last_name, password, confirm)):
        return Response({'detail': 'Complete all required account fields.'}, status=400)
    if password != confirm:
        return Response({'detail': 'The passwords do not match.'}, status=400)
    with transaction.atomic():
        item = invitation_for_token(token, lock=True)
        if not item:
            raise Http404('This invitation is invalid, expired, or already used.')
        if User.objects.filter(email__iexact=item.email).exists():
            return Response({'detail': 'An account already uses this invitation email. Contact the owner.'}, status=400)
        if User.objects.filter(username__iexact=item.email).exists():
            return Response({'detail': 'This email conflicts with an existing username. Contact the owner.'}, status=400)
        user = User(username=item.email, email=item.email, first_name=first_name.strip(), last_name=last_name.strip(), role=item.role)
        try:
            user.full_clean(exclude=['password', 'username'])
            validate_password(password, user)
        except ValidationError as error:
            return Response({'detail': error.messages}, status=400)
        user.set_password(password)
        user.save()
        item.accepted_at = timezone.now()
        item.save(update_fields=['accepted_at'])
    return Response({'ok': True})


def reset_email(user, uid, token):
    if not settings.ADMIN_URL:
        raise EmailDeliveryError('Admin URL is not configured.')
    base = settings.ADMIN_URL.rstrip('/')
    link = f'{base}/reset-password?uid={quote(uid)}&token={quote(token)}'
    send_template(user.email, 'Reset your DanceTheorist password', 'Choose a new password',
                  'A password reset was requested for your account.', link, 'Reset password',
                  'This link expires in 30 minutes and works once.')


@api_view(['POST'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicFormThrottle])
def request_password_reset(request):
    if not verify_turnstile(request, request.data.get('turnstile_token'), 'password_reset_request'):
        return Response({'detail': 'Complete the verification and try again.'}, status=400)
    message = 'If an active account matches that email, password reset instructions will be sent shortly.'
    raw_email = request.data.get('email')
    if not isinstance(raw_email, str) or len(raw_email) > 254:
        return Response({'detail': message})
    email = raw_email.strip().casefold()
    users = list(User.objects.filter(email__iexact=email, is_active=True).order_by('id')[:2])
    if len(users) == 1 and users[0].has_usable_password() and users[0].email:
        user = users[0]
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        try:
            reset_email(user, uid, token)
        except EmailDeliveryError:
            logger.warning('Password reset delivery failed')
    return Response({'detail': message})


@api_view(['POST'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicFormThrottle])
def confirm_password_reset(request):
    if not verify_turnstile(request, request.data.get('turnstile_token'), 'password_reset_confirm'):
        return Response({'detail': 'Complete the verification and try again.'}, status=400)
    try:
        user_id = force_str(urlsafe_base64_decode(request.data.get('uid', '')))
        user = User.objects.get(pk=user_id, is_active=True)
    except (ValueError, TypeError, UnicodeDecodeError, User.DoesNotExist, ValidationError):
        raise Http404('This password reset link is invalid or expired.')
    token = request.data.get('token')
    password = request.data.get('password')
    confirm = request.data.get('confirm_password')
    if not isinstance(token, str) or not default_token_generator.check_token(user, token):
        raise Http404('This password reset link is invalid or expired.')
    if not isinstance(password, str) or not isinstance(confirm, str) or password != confirm:
        return Response({'detail': 'Enter matching passwords.'}, status=400)
    try:
        validate_password(password, user)
    except ValidationError as error:
        return Response({'detail': error.messages}, status=400)
    user.set_password(password)
    user.save(update_fields=['password'])
    return Response({'ok': True})


@api_view(['POST'])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([PublicThrottle, ContactThrottle])
def contact(request):
    if not verify_turnstile(request, request.data.get('turnstile_token'), 'contact_submit'):
        return Response({'detail': 'Complete the verification and try again.'}, status=400)
    values = {key: request.data.get(key) for key in ('name', 'email', 'subject', 'message')}
    if any(not isinstance(value, str) for value in values.values()):
        return Response({'detail': 'Complete every field.'}, status=400)
    values = {key: value.strip() for key, value in values.items()}
    limits = {'name': 100, 'email': 254, 'subject': 160, 'message': 5000}
    if any(not values[key] or len(values[key]) > limit for key, limit in limits.items()):
        return Response({'detail': 'Check the fields and their length, then try again.'}, status=400)
    try:
        validate_email(values['email'])
    except ValidationError:
        return Response({'detail': 'Enter a valid email address.'}, status=400)
    item = PublicationSettings.objects.filter(pk=1).first()
    if not item or not item.contact_email:
        return Response({'detail': 'Contact messages are not configured yet.'}, status=503)
    values = {key: bleach.clean(value, tags=[], attributes={}, strip=True) for key, value in values.items()}
    values['subject'] = re.sub(r'[\x00-\x1f\x7f]+', ' ', values['subject']).strip()
    if not values['subject']:
        return Response({'detail': 'Enter a subject.'}, status=400)
    text = f"From: {values['name']} <{values['email']}>\nSubject: {values['subject']}\n\n{values['message']}"
    body = ('<h2>Website contact message</h2>'
            f"<p><strong>From:</strong> {html.escape(values['name'])} &lt;{html.escape(values['email'])}&gt;</p>"
            f"<p><strong>Subject:</strong> {html.escape(values['subject'])}</p>"
            f"<p>{html.escape(values['message']).replace(chr(10), '<br>')}</p>")
    try:
        send_email(to=item.contact_email, reply_to=values['email'], subject='Contact form: ' + values['subject'], text=text, html=body)
    except EmailDeliveryError:
        return Response({'detail': 'Your message could not be sent right now. Please try again later.'}, status=503)
    return Response({'ok': True, 'detail': 'Thank you. Your message has been sent.'})
