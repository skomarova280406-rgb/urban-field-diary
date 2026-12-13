begin;

-- Create the private bucket in the Dashboard before applying this migration.
do $$
begin
  if not exists (
    select 1
    from storage.buckets
    where id = 'note-photos'
      and public is false
      and file_size_limit = 10485760
      and allowed_mime_types = array['image/jpeg']::text[]
  ) then
    raise exception 'Create note-photos as private, with file_size_limit exactly 10485760 bytes (10 MiB) and allowed_mime_types exactly [image/jpeg]. Check the saved values in storage.buckets.';
  end if;
end
$$;

-- Notes may reference only a JPEG object in their own immutable user folder.
create function public.guard_note_photo_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.photo_id is null then
    return new;
  end if;

  if new.user_id is distinct from auth.uid() then
    raise exception 'A note photo must belong to the authenticated user';
  end if;

  if not exists (
    select 1
    from storage.objects as object
    where object.bucket_id = 'note-photos'
      and object.name = new.user_id::text || '/' || new.photo_id::text || '.jpg'
  ) then
    raise exception 'The note photo must be uploaded to the authenticated user folder first';
  end if;

  return new;
end
$$;

create trigger notes_guard_photo_reference
  before insert or update of user_id, photo_id on public.notes
  for each row execute function public.guard_note_photo_reference();

revoke all on function public.guard_note_photo_reference() from public, anon, authenticated;

-- Object keys: <authenticated-user-uuid>/<photo-uuid>.jpg.
create policy note_photos_owner_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'note-photos'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$')
  );

create policy note_photos_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'note-photos'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$')
  );

-- Existing objects are immutable. Replacements use a new photo UUID.
create policy note_photos_owner_delete_unreferenced
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'note-photos'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$')
    and not exists (
      select 1
      from public.notes as note
      where note.user_id = (select auth.uid())
        and note.photo_id::text = split_part(split_part(storage.objects.name, '/', 2), '.', 1)
    )
  );

commit;
