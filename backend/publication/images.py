"""Decode uploads and re-encode pixels; never serve uploaded active markup."""
import io
import warnings
from PIL import Image,ImageOps,UnidentifiedImageError
from rest_framework import serializers

def clean_image(file,max_side=2400):
 try:
  with warnings.catch_warnings():
   warnings.simplefilter('error',Image.DecompressionBombWarning)
   with Image.open(file,formats=['JPEG','PNG','WEBP']) as image:
    if image.width*image.height>20_000_000:raise ValueError('Image too large')
    image.load()
    image=ImageOps.exif_transpose(image).convert('RGBA')
    image.thumbnail((max_side,max_side))
    clean=Image.new('RGBA',image.size)
    clean.paste(image)
    output=io.BytesIO();clean.save(output,format='WEBP',quality=90)
    return output.getvalue()
 except (UnidentifiedImageError,OSError,ValueError,Image.DecompressionBombError,Image.DecompressionBombWarning):
  raise serializers.ValidationError({'file':'Choose a valid PNG, JPEG or WebP image up to 20 megapixels.'})

def is_public_media(item):
 if item.article_id:return item.article.status=='published'
 if item.publication_id:
  import re
  return bool(re.search(r'src=[\"\']/api/(?:public/)?media/'+str(item.pk)+r'/[\"\']',item.publication.about))
 return False
