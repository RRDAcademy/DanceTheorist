from django.urls import path,include
from rest_framework.routers import DefaultRouter
from publication import api
router=DefaultRouter()
router.register('articles',api.ArticleViewSet,basename='article')
router.register('categories',api.CategoryViewSet)
router.register('users',api.UserViewSet)
urlpatterns=[path('api/csrf/',api.csrf),path('api/login/',api.sign_in),path('api/logout/',api.sign_out),path('api/me/',api.me),path('api/settings/',api.settings),path('api/',include(router.urls))]

urlpatterns += [path('api/upload/',api.upload),path('api/media/<int:pk>/',api.media_file)]
urlpatterns += [path('api/change-password/',api.change_password)]
urlpatterns += [path('api/stories/<slug:slug>/',api.article_by_slug)]

from publication import profiles
urlpatterns += [path('api/profile/',profiles.profile),path('api/profile/photo/',profiles.profile_photo),path('api/phone-countries/',profiles.phone_countries),path('api/authors/<int:pk>/photo/',profiles.author_photo)]

from publication import public_api
urlpatterns += [
 path('api/public/articles/',public_api.articles),
 path('api/public/articles/<int:pk>/',public_api.article),
 path('api/public/stories/<slug:slug>/',public_api.story),
 path('api/public/categories/',public_api.categories),
 path('api/public/settings/',public_api.settings),
 path('api/public/media/<int:pk>/',public_api.media),
 path('api/public/authors/<int:pk>/photo/',public_api.author_photo),
]
