"""Server-side Cloudflare Turnstile verification."""
import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings


TEST_SECRET = '1x0000000000000000000000000000000AA'


def verify_turnstile(request, token, action):
    if getattr(settings, 'TURNSTILE_TEST_MODE', False):
        return token == 'test-pass'
    secret = os.getenv('TURNSTILE_SECRET_KEY', '').strip()
    if not isinstance(token, str) or not token or len(token) > 2048 or not secret:
        return False
    fields = {'secret': secret, 'response': token}
    client_ip = request.META.get('REMOTE_ADDR')
    if client_ip:
        fields['remoteip'] = client_ip
    verify_request = Request(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        data=urlencode(fields).encode('ascii'),
        headers={'Content-Type': 'application/x-www-form-urlencoded'},
        method='POST',
    )
    try:
        with urlopen(verify_request, timeout=5) as response:
            result = json.loads(response.read())
    except (HTTPError, URLError, TimeoutError, OSError, ValueError):
        return False
    if not isinstance(result, dict) or not result.get('success'):
        return False
    if settings.DEBUG and secret == TEST_SECRET:
        return True
    expected = {host.strip().lower() for host in getattr(settings, 'TURNSTILE_ALLOWED_HOSTNAMES', []) if host.strip()}
    hostname = str(result.get('hostname', '')).lower()
    return bool(expected and hostname in expected and result.get('action') == action)
