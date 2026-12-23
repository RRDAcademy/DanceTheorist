"""Small Resend API client for account and contact email."""
import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class EmailDeliveryError(Exception):
    pass


def send_email(*, to, subject, text, html, reply_to=None):
    key = os.getenv('RESEND_API_KEY', '').strip()
    sender = os.getenv('EMAIL_FROM', '').strip()
    if not key or not sender:
        raise EmailDeliveryError('Email delivery is not configured.')
    payload = {'from': sender, 'to': [to], 'subject': subject, 'text': text, 'html': html}
    if reply_to:
        payload['reply_to'] = reply_to
    request = Request(
        'https://api.resend.com/emails',
        data=json.dumps(payload).encode('utf-8'),
        headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'},
        method='POST',
    )
    try:
        with urlopen(request, timeout=10) as response:
            if response.status < 200 or response.status >= 300:
                raise EmailDeliveryError('Email provider rejected the request.')
    except (HTTPError, URLError, TimeoutError, OSError) as error:
        raise EmailDeliveryError('Email provider is temporarily unavailable.') from error
