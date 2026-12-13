# Collect Again full source update

Use this archive as a complete project folder. Extract all files into an empty folder. Keep your existing project folder as a backup and bring over its root `.env.local` separately. Next.js reads that file from the directory containing `package.json`.

## Start locally

From the extracted project root:

```sh
npm ci
npm run dev
```

Use the localhost URL printed by Next.js. Stop the old dev server if it is still serving your previous folder. The production build command is `npm run build`.

## Database

Keep your existing Supabase project and data. Apply these SQL files in order if they are still pending in your environment.

1. `supabase/039_catalog_set_builder.sql` for Catalog and Set Builder.
2. `supabase/040_collection_consignments.sql` for collection consignments.
3. `supabase/041_set_match_search.sql` for on-demand Set Match Search and card detail results.

Open **My Collection → Set Builder**, choose a checklist, and select **Find missing cards**. See [SET-BUILDER-INSTALL.md](SET-BUILDER-INSTALL.md) for catalog data and [FLEER-PILOT-INSTALL.md](FLEER-PILOT-INSTALL.md) for the optional Big O’s Fleer pilot.
