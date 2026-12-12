-- Rental agreements signed after payment.
--
-- After checkout the customer gets a private link to Barnes' rental agreement,
-- prefilled from the booking. Signing online stores the exact text they saw,
-- its SHA-256, a typed signature, consent to sign electronically, and the
-- signer's IP and browser. If they never sign online, staff collect a paper
-- signature at delivery and mark the booking "signed on paper".
--
-- The table is server-only: RLS is on with no policies, and anon/authenticated
-- have no grants. The app reads and writes it with the service-role client.

create type public.rental_agreement_status as enum (
  'pending',
  'signed_online',
  'signed_on_paper'
);

create table public.rental_agreements (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  -- Unguessable value in the customer's private link.
  access_token text not null unique check (length(access_token) >= 32),
  status public.rental_agreement_status not null default 'pending',
  template_code text not null,
  template_version text not null,
  signed_content text,
  signed_content_sha256 text,
  -- Details the customer added on the agreement page (billing address, site hazards).
  customer_details jsonb not null default '{}'::jsonb,
  signer_name text,
  esign_consent boolean not null default false,
  signed_at timestamptz,
  signer_ip text,
  signer_user_agent text,
  paper_marked_at timestamptz,
  paper_marked_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rental_agreements_online_evidence check (
    status <> 'signed_online'
    or (
      signer_name is not null
      and signed_at is not null
      and esign_consent
      and signed_content is not null
      and signed_content_sha256 is not null
    )
  ),
  constraint rental_agreements_paper_evidence check (
    status <> 'signed_on_paper' or paper_marked_at is not null
  )
);

comment on table public.rental_agreements is
  'Post-payment rental agreement per booking. Server-only (service role). Signed online rows are immutable.';

create trigger rental_agreements_set_updated_at
before update on public.rental_agreements
for each row execute function private.set_updated_at();

-- A signed agreement is evidence: once signed (online or on paper) it cannot change.
create or replace function private.guard_signed_rental_agreement()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'pending' then
    raise exception 'Rental agreement % is already signed and cannot be changed', old.id
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_signed_rental_agreement() from public, anon, authenticated;

create trigger rental_agreements_guard_signed
before update on public.rental_agreements
for each row execute function private.guard_signed_rental_agreement();

alter table public.rental_agreements enable row level security;
revoke all on table public.rental_agreements from anon, authenticated;
