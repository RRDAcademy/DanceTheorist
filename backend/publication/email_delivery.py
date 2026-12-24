"""Small Resend API client for account and contact email."""
import json
import logging
import os
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class EmailDeliveryError(Exception):
    pass


logger = logging.getLogger(__name__)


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
        headers={
            'Authorization': 'Bearer ' + key,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': 'DanceTheorist/1.0 (+https://dancetheorist.co.za)',
        },
        method='POST',
    )
    try:
        with urlopen(request, timeout=10) as response:
            if response.status < 200 or response.status >= 300:
                raise EmailDeliveryError('Email provider rejected the request.')
    except HTTPError as error:
        body = error.read()
        provider_error = 'unknown'
        body_text = body.decode('utf-8', 'replace')
        try:
            response_data = json.loads(body_text)
            if isinstance(response_data, dict):
                provider_error = str(response_data.get('name') or response_data.get('code') or 'rejected')[:100]
        except json.JSONDecodeError:
            edge_code = re.search(r'error code:\s*(\d{3,4})', body_text, re.IGNORECASE)
            if edge_code:
                provider_error = 'edge_' + edge_code.group(1)
        logger.warning('Resend rejected an email request (status=%s, error=%s).', error.code, provider_error)
        raise EmailDeliveryError('Email provider rejected the request.') from error
    except (URLError, TimeoutError, OSError) as error:
        logger.warning('Could not connect to Resend (%s).', type(error).__name__)
        raise EmailDeliveryError('Email provider is temporarily unavailable.') from error
