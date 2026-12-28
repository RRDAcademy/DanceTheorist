"""Stable, signed tokens for time-limited draft review links."""
import base64
import re

from django.core.signing import BadSignature, Signer


_SIGNER = Signer(salt='publication.draft-review-link.v1')
_TOKEN_PATTERN = re.compile(r'^[A-Za-z0-9_-]{40,180}$')


def token_for_link(link):
    payload = f'{link.pk}:{int(link.expires_at.timestamp())}'
    signed = _SIGNER.sign(payload).encode('utf-8')
    return base64.urlsafe_b64encode(signed).decode('ascii').rstrip('=')


def link_identity_from_token(token):
    if not _TOKEN_PATTERN.fullmatch(token):
        return None
    try:
        padded = token + '=' * (-len(token) % 4)
        signed = base64.b64decode(padded, altchars=b'-_', validate=True).decode('utf-8')
        payload = _SIGNER.unsign(signed)
        link_id, expires_epoch = payload.split(':', 1)
        if not link_id.isdigit() or not expires_epoch.isdigit():
            return None
        return int(link_id), int(expires_epoch)
    except (BadSignature, ValueError, UnicodeDecodeError):
        return None
