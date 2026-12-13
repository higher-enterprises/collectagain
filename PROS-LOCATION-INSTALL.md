# Pros location requirements

Apply `supabase/035_pro_location_requirements.sql` after migration 034, then merge this patch into the app. The public Pros page and results require confirmed location details. Imported records stay in the database and appear in **Claim or list a business** search. The migration starts existing listings as unconfirmed.

## Review an application

Use Supabase SQL Editor as an administrator. The dealer submits ownership evidence through the claim or new listing form.

```sql
select c.id, d.name, d.slug, c.evidence, c.created_at
from public.business_claims c
join public.directory_listings d on d.id = c.listing_id
where c.status = 'pending'
order by c.created_at;
```

Use the exact claim ID to approve. Pass `false` to reject. Approval grants manager access. An existing listing still needs its manager to save the required location details.

```sql
select public.ca_pro_review_application('CLAIM_UUID'::uuid, true);
```

## Handle an upgrade or workspace request

```sql
select d.name, d.slug, d.phone, r.kind, r.created_at
from public.pro_service_requests r
join public.directory_listings d on d.id = r.listing_id
order by r.created_at desc;
```

Activate the appointment feature after handling the dealer’s purchase or approval. Collectors submit a preferred time through Business inquiries. The business confirms it in the conversation.

```sql
update public.directory_listings
set appointment_booking_enabled = true
where slug = 'APPROVED_BUSINESS_SLUG';
```

Regus requests appear in the same service request list. Follow up using the dealer’s public contact information.
