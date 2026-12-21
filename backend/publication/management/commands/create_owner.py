import getpass
from django.core.management.base import BaseCommand,CommandError
from django.contrib.auth.password_validation import validate_password
from publication.models import User
class Command(BaseCommand):
 help='Create an owner account interactively'
 def handle(self,*args,**kwargs):
  username=input('Username: ').strip()
  password=getpass.getpass('Password: ')
  if password!=getpass.getpass('Confirm password: '):raise CommandError('Passwords differ')
  user=User(username=username,role='owner')
  validate_password(password,user);user.set_password(password);user.save()
  self.stdout.write('Owner created')
