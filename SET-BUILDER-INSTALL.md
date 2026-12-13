# Catalog and Set Builder

Apply `supabase/039_catalog_set_builder.sql` after the existing project migrations. Apply `supabase/040_collection_consignments.sql` and `supabase/041_set_match_search.sql` in order to enable the complete update. The migration extends the installed `ca.catalog`, `ca.resources`, `ca.categories`, and Want List tables. It retains existing catalog IDs.

- Open `/catalog` to browse published catalog entries or filter by era, brand, and manufacturer. Era pages link to their filtered catalog.
- Open **My Collection → Set Builder**. Choose a published checklist and create a collection or attach the checklist to an existing collection. Use **Link an owned item** to resolve an unlinked copy, or **Move to this collection** to move an exact match you already own elsewhere.
- Review progress, then select **Find missing cards** to load availability and completion options. Open a card to see its listing and collector matches. A two-way trade match is based on the other collector's published Want List. The link opens Tradespace with both items selected for review. It does not submit the proposal.
- **Save missing items to Want List** creates a private list and refreshes that generated list on subsequent exports. Alternative editions accepted by a checklist are included individually as options.

## Publish catalog data

The optional Fleer Platinum Finish checklist is supplied in the [Fleer pilot](FLEER-PILOT-INSTALL.md). Use existing `ca.catalog.id` values for the following rows.

| Table | Records to load |
| --- | --- |
| `catalog_reference_details` | Approved reference image URL and source, plus manufacturer, brand, series, item number, and edition where applicable. |
| `catalog_checklists` | One reviewed checklist with a title, category, and source URL. Keep `published=false` until its slots are ready. |
| `catalog_checklist_slots` | One row per required item, with a unique position in its checklist and a display label. |
| `catalog_checklist_matches` | The catalog UUIDs accepted by each slot. Enter one UUID for an exact requirement or multiple for allowed alternatives. Within a checklist, a catalog UUID can count toward only one slot. |
| `catalog_market_matches` | One confirmed Shopify or eBay listing match, with a unique key, catalog UUID, destination URL, and expiry. Add price and currency when known. Refresh or expire the row when a listing changes. |

Set `published=true` once every checklist slot has at least one published catalog match. Catalog offers are shown only while their confirmed mapping is current. This release provides the mapping tables and live-expiry checks. An automated external listing import and verification job still needs to be connected.

Completion options show current trade leads and known fixed prices in one selected currency. An auction bid is displayed separately from a purchase estimate. The subtotal excludes fees, shipping, taxes, and items offered in trade.
