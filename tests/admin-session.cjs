const base=require('@playwright/test');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const python=path.join(root,'backend/.venv312/bin/python');
const setup="import os,sys;sys.path.insert(0,'backend');os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings');import django;django.setup();from django.contrib.sessions.backends.db import SessionStore;from publication.models import User;user=User.objects.filter(is_active=True,role='owner').first();assert user,'A local owner account is required';session=SessionStore();session['_auth_user_id']=str(user.pk);session['_auth_user_backend']='django.contrib.auth.backends.ModelBackend';session['_auth_user_hash']=user.get_session_auth_hash();session.save();print(session.session_key)";
const test=base.test.extend({adminSession:[async({context},use)=>{
 const key=execFileSync(python,['-c',setup],{cwd:root,encoding:'utf8'}).trim();
 try{await context.addCookies([{name:'sessionid',value:key,domain:'localhost',path:'/',httpOnly:true,sameSite:'Lax'}]);await use()}
 finally{execFileSync(python,['-c',"import os,sys;sys.path.insert(0,'backend');os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings');import django;django.setup();from django.contrib.sessions.backends.db import SessionStore;SessionStore(os.environ['EDITOR_TEST_SESSION']).delete()"],{cwd:root,env:{...process.env,EDITOR_TEST_SESSION:key},stdio:'pipe'})}
},{auto:true}]});
module.exports={test,expect:base.expect};
