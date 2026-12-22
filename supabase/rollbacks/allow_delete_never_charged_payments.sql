-- Restores the original guard: no payment row is ever deletable.
create or replace function private.guard_payment_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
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
