from django.urls import path,include
from rest_framework.routers import DefaultRouter
from publication import api
router=DefaultRouter()
router.register('stories',api.ArticleViewSet,basename='article')
router.register('categories',api.CategoryViewSet)
router.register('appreciated-videos',api.AppreciatedVideoViewSet,basename='appreciated-video')
router.register('users',api.UserViewSet)
urlpatterns=[path('api/csrf/',api.csrf),path('api/login/',api.sign_in),path('api/logout/',api.sign_out),path('api/me/',api.me),path('api/settings/',api.settings),path('api/',include(router.urls))]

urlpatterns += [path('api/upload/',api.upload),path('api/media/<int:pk>/',api.media_file)]
urlpatterns += [path('api/change-password/',api.change_password)]
urlpatterns += [path('api/stories/<slug:slug>/',api.article_by_slug)]

from publication import profiles
urlpatterns += [path('api/profile/',profiles.profile),path('api/profile/photo/',profiles.profile_photo),path('api/phone-countries/',profiles.phone_countries),path('api/authors/<int:pk>/photo/',profiles.author_photo)]

from publication import public_api
from publication import interactions
from publication import auth_flows
from publication import review_links
urlpatterns += [
 path('api/public/stories/',public_api.stories),
 path('api/public/stories/<int:pk>/',public_api.article),
 path('api/public/stories/<slug:slug>/',public_api.story),
 path('api/public/reviews/<str:token>/',public_api.review_story),
 path('api/public/reviews/<str:token>/media/<int:pk>/',public_api.review_media),
 path('api/public/reviews/<str:token>/author-photo/',public_api.review_author_photo),
 path('api/public/categories/',public_api.categories),
 path('api/public/videos/',public_api.appreciated_videos),
 path('api/public/settings/',public_api.settings),
 path('api/public/media/<int:pk>/share/',public_api.media_share_image),
 path('api/public/media/<int:pk>/',public_api.media),
 path('api/public/authors/<int:pk>/photo/',public_api.author_photo),
 path('api/public/stories/<int:article_id>/comments/',interactions.comments),
 path('api/public/stories/<int:article_id>/reaction/',interactions.reactions),
 path('api/comments/',interactions.admin_comments),
 path('api/comments/<int:comment_id>/',interactions.delete_comment),
 path('api/stories/<int:article_id>/reactions/',interactions.admin_reactions),
 path('api/stories/<int:article_id>/review-link/',review_links.draft_review_link),
 path('api/invitations/',auth_flows.invitations),
 path('api/invitations/<int:invitation_id>/resend/',auth_flows.resend_invitation),
 path('api/invitations/<int:invitation_id>/',auth_flows.revoke_invitation),
 path('api/invitations/accept/details/',auth_flows.invitation_details),
 path('api/invitations/accept/',auth_flows.accept_invitation),
 path('api/password-reset/',auth_flows.request_password_reset),
 path('api/password-reset/confirm/',auth_flows.confirm_password_reset),
 path('api/public/contact/',auth_flows.contact),
]

urlpatterns += [path('api/media/<int:pk>/cover/',api.set_cover)]

urlpatterns += [path('api/save-story/',api.save_story),path('api/save-publication/',api.save_publication)]
