from html import escape
from django.db import migrations

def convert(apps,schema_editor):
 Article=apps.get_model('publication','Article')
 for article in Article.objects.using(schema_editor.connection.alias).all().iterator():
  images=list(article.media.filter(content_type__startswith='image/'))
  by_id={m.id:m for m in images}
  used=set()
  def picture(media,align='center',size='100%'):
   used.add(media.id)
   caption=' · '.join(x for x in [media.caption,media.credit] if x)
   return f'<figure data-media-id="{media.id}" data-align="{align}" data-size="{size}"><img src="/api/media/{media.id}/" alt="{escape(media.alt,quote=True)}">'+(f'<figcaption>{escape(caption)}</figcaption>' if caption else '')+'</figure>'
  parts=[]
  if images:
   cover=next((m for m in images if m.is_cover),images[0]);parts.append(picture(cover,'left','50%'))
  # Preserve both body and layout text. Never discard saved author content.
  if article.body:parts.append(article.body)
  for block in article.blocks or []:
   if not isinstance(block,dict):continue
   media=by_id.get(block.get('media_id'))
   kind=block.get('type');text=block.get('text','');heading=block.get('heading','')
   if media and media.id not in used:parts.append(picture(media,block.get('side','right') if kind=='split' else 'center','50%' if kind=='split' else '100%'))
   if kind=='quote':parts.append('<blockquote><p>'+escape(text)+'</p>'+('<p>'+escape(heading)+'</p>' if heading else '')+'</blockquote>')
   else:
    content=('<h2>'+escape(heading)+'</h2>' if heading else '')+text
    parts.append('<section class="document-highlight">'+content+'</section>' if kind=='highlight' else content)
  for media in images:
   if media.id not in used:parts.append(picture(media))
  Article.objects.using(schema_editor.connection.alias).filter(pk=article.pk).update(body=''.join(parts))

class Migration(migrations.Migration):
 dependencies=[('publication','0005_remove_article_excerpt')]
 operations=[migrations.RunPython(convert,migrations.RunPython.noop),migrations.RemoveField(model_name='article',name='blocks')]
