
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = "temporary-migration-generation-key"
DEBUG = True
ALLOWED_HOSTS = ["*"]

INSTALLED_APPS = [
    "config.apps.MongoAdminConfig",
    "config.apps.MongoAuthConfig",
    "config.apps.MongoContentTypesConfig",
    "django_mongodb_backend",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    "company",
    "item",
    "ledger",
    "accounts",
    "purchase",
    "sale",
    "Setting",
    "Payment",
    "Receipt",
    "Expense",
    "units",
    "transaction",
]

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "company.scoping.CompanyMiddleware",
    "accounts.middleware.AccessMiddleware",
]

AUTH_USER_MODEL = "accounts.User"

DATABASES = {
    "default": {
        "ENGINE": "django_mongodb_backend",
        "HOST": "mongodb://127.0.0.1:27017/?replicaSet=rs0",
        "NAME": "gst_desktop_db",
    }
}

DEFAULT_AUTO_FIELD = "django_mongodb_backend.fields.ObjectIdAutoField"

MIGRATION_MODULES = {
    "admin": "mongo_migrations.admin",
    "auth": "mongo_migrations.auth",
    "contenttypes": "mongo_migrations.contenttypes",
    "sessions": "mongo_migrations.sessions",

    "company": "mongo_migrations.company",
    "item": "mongo_migrations.item",
    "ledger": "mongo_migrations.ledger",
    "accounts": "mongo_migrations.accounts",
    "purchase": "mongo_migrations.purchase",
    "sale": "mongo_migrations.sale",
    "Setting": "mongo_migrations.Setting",
    "Payment": "mongo_migrations.Payment",
    "Receipt": "mongo_migrations.Receipt",
    "Expense": "mongo_migrations.Expense",
    "units": "mongo_migrations.units",
    "transaction": "mongo_migrations.transaction",
}

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
