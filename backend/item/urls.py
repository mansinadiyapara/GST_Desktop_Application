from django.urls import path
from . import views

urlpatterns = [
    # item_group
    path("api/groups/", views.get_groups),
    path("api/groups/add/", views.add_group),
    path("api/groups/update/<int:id>/", views.update_group),
    path("api/groups/trash/<int:id>/", views.trash_group),
    path("api/groups/restore/<int:id>/", views.restore_group),
    path("api/groups/delete/<int:id>/", views.delete_group),
    # item_master
    path("api/items/", views.get_items),
    path("api/items/add/", views.add_item),
    path("api/items/update/<int:id>/", views.update_item),
    path("api/items/trash/<int:id>/", views.trash_item),
    path("api/items/restore/<int:id>/", views.restore_item),
    path("api/items/delete/<int:id>/", views.delete_item),
]