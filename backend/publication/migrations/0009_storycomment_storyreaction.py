from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('publication', '0008_remove_article_weekly_column')]

    operations = [
        migrations.CreateModel(
            name='StoryComment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('visitor_hash', models.CharField(db_index=True, max_length=64)),
                ('name', models.CharField(blank=True, max_length=80)),
                ('body', models.CharField(max_length=2000)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('article', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='comments', to='publication.article')),
            ],
            options={'ordering': ['created_at']},
        ),
        migrations.CreateModel(
            name='StoryReaction',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('visitor_hash', models.CharField(max_length=64)),
                ('value', models.CharField(choices=[('like', 'Like'), ('dislike', 'Dislike')], max_length=7)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('article', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='reactions', to='publication.article')),
            ],
        ),
        migrations.AddConstraint(
            model_name='storyreaction',
            constraint=models.UniqueConstraint(fields=('article', 'visitor_hash'), name='unique_story_visitor_reaction'),
        ),
        migrations.AddIndex(
            model_name='storyreaction',
            index=models.Index(fields=['article', 'value'], name='storyreact_article_value_idx'),
        ),
        migrations.AddIndex(
            model_name='storycomment',
            index=models.Index(fields=['article', 'created_at'], name='storycomment_article_time_idx'),
        ),
    ]
