from django.core.management.base import BaseCommand, CommandError

from publication.images import make_placeholder
from publication.models import Media, User
from publication.storage import storage


class Command(BaseCommand):
    help = 'Generate compact image placeholders for existing uploaded media and author photos.'

    def handle(self, *args, **options):
        updated_media = 0
        updated_photos = 0
        failures = []
        for item in Media.objects.filter(preview='').iterator():
            try:
                preview = make_placeholder(storage(item.provider).get(item.key))
                Media.objects.filter(pk=item.pk).update(preview=preview)
                updated_media += 1
            except Exception as error:
                failures.append(f'media {item.pk}: {error.__class__.__name__}')
        for user in User.objects.exclude(photo_key='').filter(photo_preview='').iterator():
            try:
                preview = make_placeholder(storage(user.photo_provider).get(user.photo_key))
                User.objects.filter(pk=user.pk).update(photo_preview=preview)
                updated_photos += 1
            except Exception as error:
                failures.append(f'user {user.pk} photo: {error.__class__.__name__}')
        self.stdout.write(self.style.SUCCESS(f'Updated {updated_media} media previews and {updated_photos} author photo previews.'))
        if failures:
            raise CommandError(f'{len(failures)} previews could not be generated: ' + '; '.join(failures[:10]))
