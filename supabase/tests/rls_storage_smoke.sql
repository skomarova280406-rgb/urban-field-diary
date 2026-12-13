-- Manual integration test; never run against data you want to keep.
-- Replace every placeholder before use. Run the entire script in SQL Editor.
-- It rolls back its diary DML; Storage metadata is read-only here.
-- First create two confirmed accounts and one photo note per account through
-- the application. Use their auth.users IDs and note photo_id UUIDs below.
-- Also verify that the corresponding Storage objects exist before proceeding.
-- This SQL reads Storage metadata only. Never INSERT/UPDATE/DELETE storage.objects
-- directly: test Storage writes and deletes through the authenticated Storage API.

begin;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'USER_A_UUID', true);

insert into public.trips (user_id, id, title, date)
values ('USER_A_UUID', 'rls-test-a-trip', 'RLS test A', current_date);

insert into public.notes (
  user_id, id, trip_id, photo_id, topic, source, tags, description
) values (
  'USER_A_UUID', 'rls-test-a-note', 'rls-test-a-trip', 'PHOTO_A_UUID',
  'flows', 'personal', array['rls-test'], 'RLS test note'
);

insert into public.counts (user_id, id, trip_id, total, duration)
values ('USER_A_UUID', 'rls-test-a-count', 'rls-test-a-trip', 5, 60);

select set_config('request.jwt.claim.sub', 'USER_B_UUID', true);
insert into public.trips (user_id, id, title, date)
values ('USER_B_UUID', 'rls-test-b-trip', 'RLS test B', current_date);

insert into public.notes (
  user_id, id, trip_id, photo_id, topic, source, tags, description
) values (
  'USER_B_UUID', 'rls-test-b-note', 'rls-test-b-trip', 'PHOTO_B_UUID',
  'flows', 'personal', array['rls-test'], 'RLS test note'
);

insert into public.counts (user_id, id, trip_id, total, duration)
values ('USER_B_UUID', 'rls-test-b-count', 'rls-test-b-trip', 7, 60);

-- User A cannot see B's rows or Storage object, even through direct SQL/API role.
select set_config('request.jwt.claim.sub', 'USER_A_UUID', true);
do $$
begin
  if exists (select 1 from public.trips where id = 'rls-test-b-trip') then
    raise exception 'FAIL: user A can read user B trip';
  end if;
  if exists (select 1 from public.notes where id = 'rls-test-b-note') then
    raise exception 'FAIL: user A can read user B note';
  end if;
  if exists (select 1 from public.counts where id = 'rls-test-b-count') then
    raise exception 'FAIL: user A can read user B count';
  end if;
  if exists (
    select 1 from storage.objects
    where bucket_id = 'note-photos'
      and name = 'USER_B_UUID/PHOTO_B_UUID.jpg'
  ) then
    raise exception 'FAIL: user A can read user B Storage object metadata';
  end if;
end
$$;

-- A cannot attach a note to B's trip (composite FK) or photo (trigger check).
do $$
begin
  begin
    insert into public.trips (user_id, id, title, date)
    values ('USER_B_UUID', 'rls-test-spoofed-owner', 'Spoofed owner', current_date);
    raise exception using errcode = 'ZX001', message = 'FAIL: user A inserted a row for user B';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.notes (user_id, id, trip_id, topic, source)
    values ('USER_A_UUID', 'rls-test-foreign-trip', 'rls-test-b-trip', 'flows', 'personal');
    raise exception using errcode = 'ZX001', message = 'FAIL: foreign trip_id accepted';
  exception when foreign_key_violation then null;
  end;

  begin
    update public.notes set photo_id = 'PHOTO_B_UUID'
    where id = 'rls-test-a-note' and user_id = 'USER_A_UUID';
    raise exception using errcode = 'ZX001', message = 'FAIL: foreign photo_id accepted';
  exception when raise_exception then
    if sqlerrm = 'FAIL: foreign photo_id accepted' then raise; end if;
  end;
end
$$;

-- A cannot change or delete B's rows through direct DML either.
update public.trips set title = 'Changed by A'
where user_id = 'USER_B_UUID' and id = 'rls-test-b-trip';
update public.notes set description = 'Changed by A'
where user_id = 'USER_B_UUID' and id = 'rls-test-b-note';
update public.counts set total = 999
where user_id = 'USER_B_UUID' and id = 'rls-test-b-count';
delete from public.trips where user_id = 'USER_B_UUID' and id = 'rls-test-b-trip';
delete from public.notes where user_id = 'USER_B_UUID' and id = 'rls-test-b-note';
delete from public.counts where user_id = 'USER_B_UUID' and id = 'rls-test-b-count';
select set_config('request.jwt.claim.sub', 'USER_B_UUID', true);
do $$
begin
  if not exists (select 1 from public.trips where id = 'rls-test-b-trip' and title = 'RLS test B') then
    raise exception 'FAIL: user A changed or deleted user B trip';
  end if;
  if not exists (select 1 from public.notes where id = 'rls-test-b-note' and description = 'RLS test note') then
    raise exception 'FAIL: user A changed or deleted user B note';
  end if;
  if not exists (select 1 from public.counts where id = 'rls-test-b-count' and total = 7) then
    raise exception 'FAIL: user A changed or deleted user B count';
  end if;
end
$$;

select set_config('request.jwt.claim.sub', 'USER_A_UUID', true);

-- A can update its own trip, note and count, but cannot change row ownership.
update public.trips set title = 'RLS test A updated'
where user_id = 'USER_A_UUID' and id = 'rls-test-a-trip';
update public.notes set description = 'Updated by A'
where user_id = 'USER_A_UUID' and id = 'rls-test-a-note';
update public.counts set total = 6
where user_id = 'USER_A_UUID' and id = 'rls-test-a-count';

do $$
begin
  begin
    update public.trips set user_id = 'USER_B_UUID'
    where user_id = 'USER_A_UUID' and id = 'rls-test-a-trip';
    raise exception using errcode = 'ZX001', message = 'FAIL: user_id update allowed';
  exception when insufficient_privilege then null;
  end;
  if not exists (select 1 from public.trips where id = 'rls-test-a-trip' and title = 'RLS test A updated') then
    raise exception 'FAIL: owner trip update failed';
  end if;
  if not exists (select 1 from public.notes where id = 'rls-test-a-note' and description = 'Updated by A') then
    raise exception 'FAIL: owner note update failed';
  end if;
  if not exists (select 1 from public.counts where id = 'rls-test-a-count' and total = 6) then
    raise exception 'FAIL: owner count update failed';
  end if;
end
$$;

-- A cannot see B's Storage object, while its own linked object remains visible.
do $$
begin
  if not exists (select 1 from storage.objects where bucket_id = 'note-photos' and name = 'USER_A_UUID/PHOTO_A_UUID.jpg') then
    raise exception 'FAIL: owner photo disappeared while linked';
  end if;
end
$$;

delete from public.counts where user_id = 'USER_A_UUID' and id = 'rls-test-a-count';
delete from public.notes where user_id = 'USER_A_UUID' and id = 'rls-test-a-note';
delete from public.trips where user_id = 'USER_A_UUID' and id = 'rls-test-a-trip';

-- User B has the same CRUD rights for B's own records and object.
select set_config('request.jwt.claim.sub', 'USER_B_UUID', true);
do $$
begin
  if not exists (select 1 from public.trips where id = 'rls-test-b-trip') then
    raise exception 'FAIL: user B cannot read own trip';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'note-photos' and name = 'USER_B_UUID/PHOTO_B_UUID.jpg') then
    raise exception 'FAIL: user B cannot read own photo metadata';
  end if;
end
$$;
update public.trips set title = 'RLS test B updated'
where user_id = 'USER_B_UUID' and id = 'rls-test-b-trip';
update public.notes set description = 'Updated by B'
where user_id = 'USER_B_UUID' and id = 'rls-test-b-note';
update public.counts set total = 8
where user_id = 'USER_B_UUID' and id = 'rls-test-b-count';
delete from public.counts where user_id = 'USER_B_UUID' and id = 'rls-test-b-count';
delete from public.notes where user_id = 'USER_B_UUID' and id = 'rls-test-b-note';
delete from public.trips where user_id = 'USER_B_UUID' and id = 'rls-test-b-trip';

-- Anonymous users have no table or Storage metadata access and cannot insert.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  begin
    perform 1 from public.trips;
    raise exception using errcode = 'ZX001', message = 'FAIL: guest can select trips';
  exception when insufficient_privilege then null;
  end;
  begin
    if exists (select 1 from storage.objects where bucket_id = 'note-photos') then
      raise exception using errcode = 'ZX001', message = 'FAIL: guest can select photos';
    end if;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.trips (id, title, date) values ('rls-test-guest', 'Guest', current_date);
    raise exception using errcode = 'ZX001', message = 'FAIL: guest can insert trips';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.trips set title = 'Guest update';
    raise exception using errcode = 'ZX001', message = 'FAIL: guest can update trips';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.trips;
    raise exception using errcode = 'ZX001', message = 'FAIL: guest can delete trips';
  exception when insufficient_privilege then null;
  end;
end
$$;

rollback;
