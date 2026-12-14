begin;

-- Keep existing diary IDs as text. IDs are unique within each account.
create table public.trips (
  user_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  id text not null default gen_random_uuid()::text check (id <> ''),
  title text not null check (btrim(title) <> ''),
  date date not null check (isfinite(date)),
  created_at timestamptz not null default now() check (isfinite(created_at)),
  primary key (user_id, id)
);

create table public.notes (
  user_id uuid not null default auth.uid(),
  id text not null default gen_random_uuid()::text check (id <> ''),
  trip_id text not null,
  photo_id uuid,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  topic text not null check (topic in (
    'flows', 'sidewalks', 'greenery', 'improvement', 'attractions', 'safety', 'accessibility', 'other'
  )),
  topic_custom text,
  source text not null check (source in ('personal', 'interview', 'archive', 'press', 'social')),
  tags text[] not null default '{}' check (array_position(tags, null) is null),
  description text not null default '',
  created_at timestamptz not null default now() check (isfinite(created_at)),
  updated_at timestamptz check (isfinite(updated_at)),
  primary key (user_id, id),
  foreign key (user_id, trip_id) references public.trips (user_id, id) on delete restrict
);

create table public.counts (
  user_id uuid not null default auth.uid(),
  id text not null default gen_random_uuid()::text check (id <> ''),
  trip_id text not null,
  total bigint not null check (total between 0 and 9007199254740991),
  duration double precision not null check (duration > 0 and duration < 'Infinity'::double precision),
  created_at timestamptz not null default now() check (isfinite(created_at)),
  primary key (user_id, id),
  foreign key (user_id, trip_id) references public.trips (user_id, id) on delete restrict
);

create index notes_trip_idx on public.notes (user_id, trip_id);
create index notes_photo_idx on public.notes (user_id, photo_id) where photo_id is not null;
create index counts_trip_idx on public.counts (user_id, trip_id);

alter table public.trips enable row level security;
alter table public.notes enable row level security;
alter table public.counts enable row level security;

revoke all on public.trips, public.notes, public.counts from public, anon, authenticated;
grant select, insert, delete on public.trips, public.notes, public.counts to authenticated;

-- Identity columns cannot be changed through the authenticated role.
grant update (title, date) on public.trips to authenticated;
grant update (trip_id, photo_id, lat, lng, topic, topic_custom, source, tags, description, updated_at)
  on public.notes to authenticated;
grant update (trip_id, total, duration, created_at) on public.counts to authenticated;

create policy trips_owner
  on public.trips for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy notes_owner
  on public.notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy counts_owner
  on public.counts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;
