from django.db import migrations

UNITS = [
    ("BAG", "Bags", 0),
    ("BDL", "Bundles", 0),
    ("BOX", "Boxes", 0),
    ("BTL", "Bottles", 0),
    ("CAN", "Cans", 0),
    ("DOZ", "Dozens", 0),
    ("GMS", "Grams", 2),
    ("KGS", "Kilograms", 3),
    ("LTR", "Litres", 2),
    ("MTR", "Meters", 2),
    ("NOS", "Numbers", 0),
    ("PAC", "Packets", 0),
    ("PCS", "Pieces", 0),
    ("PRS", "Pairs", 0),
    ("QTL", "Quintals", 2),
    ("ROL", "Rolls", 0),
    ("SET", "Sets", 0),
    ("SQF", "Square Feet", 2),
    ("TON", "Tonnes", 3),
    ("UNT", "Units", 0),
]


def add_units(apps, schema_editor):
    Unit = apps.get_model("units", "Unit")
    for code, name, places in UNITS:
        Unit.objects.get_or_create(code=code, defaults={"name": name, "decimal_places": places})


class Migration(migrations.Migration):

    dependencies = [("units", "0001_initial")]

    operations = [migrations.RunPython(add_units, migrations.RunPython.noop)]
