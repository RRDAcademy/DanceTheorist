from django.db import migrations


def secure_public_tables(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != 'postgresql':
        return

    quote = connection.ops.quote_name
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_user")
        creator_role = cursor.fetchone()[0]
        cursor.execute("SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')")
        api_roles = [quote(row[0]) for row in cursor.fetchall()]
        grantees = ', '.join(api_roles + ['PUBLIC'])

        cursor.execute(
            f'REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA {quote("public")} '
            f'FROM {grantees}'
        )
        cursor.execute(
            f'REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA {quote("public")} '
            f'FROM {grantees}'
        )
        cursor.execute(
            f'ALTER DEFAULT PRIVILEGES FOR ROLE {quote(creator_role)} '
            f'IN SCHEMA {quote("public")} REVOKE ALL ON TABLES FROM {grantees}'
        )
        cursor.execute(
            f'ALTER DEFAULT PRIVILEGES FOR ROLE {quote(creator_role)} '
            f'IN SCHEMA {quote("public")} REVOKE ALL ON SEQUENCES FROM {grantees}'
        )
        cursor.execute(
            "SELECT c.relname FROM pg_class c "
            "JOIN pg_namespace n ON n.oid = c.relnamespace "
            "WHERE n.nspname = 'public' AND c.relkind = 'r'"
        )
        for (table_name,) in cursor.fetchall():
            cursor.execute(
                f'ALTER TABLE {quote("public")}.{quote(table_name)} '
                'ENABLE ROW LEVEL SECURITY'
            )


class Migration(migrations.Migration):
    atomic = True

    dependencies = [
        ('publication', '0014_draftreviewlink'),
    ]

    operations = [
        migrations.RunPython(secure_public_tables, migrations.RunPython.noop),
    ]
