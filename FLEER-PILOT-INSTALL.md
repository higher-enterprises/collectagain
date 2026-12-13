# Big O’s Fleer Platinum Finish pilot

The checklist has 200 distinct card numbers derived from the Platinum Finish section at https://mycardbatch.com/checklists/fleer-platinum-2002-basketball. Card names #1–100 also agree with https://www.tcdb.com/Prices.cfm/sid/27522/2002-03-Fleer-Platinum---Platinum-Finish. The set is the numbered parallel of 2002–03 Fleer Platinum Basketball, listed separately from the insert sets. This card is #68 Mike Miller, Memphis Grizzlies, numbered 35/100. The set is shown with its 2002–03 season and 2003 release year.

1. Apply migration 039 if needed, then apply `supabase/040_collection_consignments.sql`.
2. Run `fleer_platinum_finish_2002_03_seed.sql`. It inserts 200 exact parallel catalog entries and publishes their checklist. This revision supplies the live-schema fields `ca.resources.kind`, `ca.resources.slug`, and `ca.catalog.year_precision`.
3. Run `bigos_add_mike_miller_collection.sql` after entering the intended personal Collect Again sign-in email, or use **My Collection → Add Collectible** and select the exact #68 Platinum Finish catalog result. Use serial number `35/100` on your copy.
4. Start the full project and open **My Collection → Settings → Collections**, open the collection, and choose **Trade & consignment → Consign with a dealer**. Select Big O’s Collectibles. If you are a manager of that listing, the consignment registers directly. Otherwise a manager accepts it in **My Businesses → Consignments**. Pending and active assignments remove the item from direct trade or sale availability. Accepting the assignment records consignment status in Collect Again. It does not publish a Shopify product or handle settlement.

`fleer_reference_photo_sources.csv` records research leads. No third-party scans are imported into the catalog. Use approved exact-parallel images for catalog fallback and photos of the physical copy for the sale listing.
