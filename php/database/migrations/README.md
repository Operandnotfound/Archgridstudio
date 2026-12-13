# Migrations

`0001_baseline.sql` records that `../schema.sql` is the baseline.
Add future changes as numbered files and apply them in order.

## Checking what has been applied

```sql
SELECT setting_key, setting_value, updated_at FROM settings;
```

Record an applied migration by inserting a row:

```sql
INSERT INTO settings (setting_key, setting_value) VALUES ('migration_0002', '2026-12-13');
```

## Rolling back

Every migration must be reversible by hand: write the exact reversal SQL as a
comment block at the bottom of the migration file. There is no automatic
down-migration tool on shared hosting, and there should not be one pretending
to exist.
