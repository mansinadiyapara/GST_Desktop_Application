from django.urls import path
from . import views

urlpatterns = [
    # ledger_group
    path("api/ledger-groups/", views.get_groups),
    path("api/ledger-groups/add/", views.add_group),
    path("api/ledger-groups/update/<str:id>/", views.update_group),
    path("api/ledger-groups/trash/<str:id>/", views.trash_group),
    path("api/ledger-groups/restore/<str:id>/", views.restore_group),
    path("api/ledger-groups/delete/<str:id>/", views.delete_group),
    # ledger_master
    path("api/ledgers/", views.get_ledgers),
    path("api/ledgers/add/", views.add_ledger),
    path("api/ledgers/update/<str:id>/", views.update_ledger),
    path("api/ledgers/trash/<str:id>/", views.trash_ledger),
    path("api/ledgers/restore/<str:id>/", views.restore_ledger),
    path("api/ledgers/delete/<str:id>/", views.delete_ledger),
    path("api/ledger-statement/<str:ledger_id>/",views.ledger_statement,name="ledger_statement" ),
]