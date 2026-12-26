# Supabase

- `migrations/`: the database. Files run in name order, once each. To change the database, add a new file; never edit one that has already been applied.
- `templates/`: email templates, Arabic and English in one message. They do not reach the hosted project by themselves: copy each one, with its subject from `config.jsonc`, to Authentication → Email Templates. Links start with Site URL, which must be the https address of the site.
- `config.jsonc`: settings for local development only (`npm run db:start`).
- `seed.sql`: local development only.

The hosted project applies new migrations when they reach `main`, through the Supabase GitHub integration.
