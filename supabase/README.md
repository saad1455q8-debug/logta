# Supabase

- `migrations/`: the database. Files run in name order, once each. To change the database, add a new file; never edit one that has already been applied.
- `templates/`: Arabic email templates. Copy them to Authentication → Email Templates in the hosted project.
- `templates/recovery-code.html`: the password message with a code and no link, replacing `recovery.html`. Publish the website first: the version before it has nowhere to type a code. Before the template, set Email OTP length to 8 digits in the hosted project, because Supabase limits wrong codes per IP address, not per code. Links already sent keep working, through `/auth/confirm`.
- `templates/confirmation-code.html`: the activation message with a code, replacing `confirmation.html`. The same order applies: website first, then the template.
- `config.jsonc`: settings for local development only (`npm run db:start`).
- `seed.sql`: local development only.

The hosted project applies new migrations when they reach `main`, through the Supabase GitHub integration.
