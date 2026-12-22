-- Allow cleanup of abandoned checkouts.
--
-- A payments row is written before the customer reaches Stripe, so leaving the
-- payment page creates a row even though no money moved. Those rows blocked
-- deletion of the booking forever.
--
-- DELETE is now allowed only when the payment never settled, never got a Stripe
-- payment intent, is in an unpaid status, and its booking is draft or
-- cancelled. Every payment that took money stays undeletable, and settled
-- financial fields stay immutable exactly as before.
create or replace function private.guard_payment_row()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_booking_status public.booking_status;
begin
  if tg_op = 'DELETE' then
    if old.succeeded_at is null
      and old.stripe_payment_intent_id is null
      and old.status in ('requires_payment', 'canceled', 'failed')
    then
      select status into parent_booking_status
      from public.bookings
      where id = old.booking_id;

      if parent_booking_status in ('draft', 'cancelled') then
        return old;
      end if;
    end if;

    raise exception 'payments are not deletable';
  end if;

  if old.succeeded_at is not null then
    if new.amount_cents <> old.amount_cents
      or new.currency_code <> old.currency_code
      or new.succeeded_at is distinct from old.succeeded_at
      or new.stripe_payment_intent_id is distinct from old.stripe_payment_intent_id
    then
      raise exception 'settled payment financial fields are immutable';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.guard_payment_row() from public, anon, authenticated;
