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
