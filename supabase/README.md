# Supabase

- `migrations/`: the database. Files run in name order, once each. To change the database, add a new file; never edit one that has already been applied.
- `templates/`: Arabic email templates. Copy them to Authentication → Email Templates in the hosted project.
- `config.jsonc`: settings for local development only (`npm run db:start`).
- `seed.sql`: local development only.

The hosted project applies new migrations when they reach `main`, through the Supabase GitHub integration.
