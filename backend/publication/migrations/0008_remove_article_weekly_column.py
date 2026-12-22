from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('publication', '0007_media_publication_alter_media_article_and_more'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='article',
            name='weekly_column',
        ),
    ]
