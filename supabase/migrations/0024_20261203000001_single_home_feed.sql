-- Home has one feed: the signed-in user's posts and posts from people they
-- follow. The separate global "for-you" mode has been removed.
drop function public.get_home_feed(integer, timestamptz, uuid, text);

create function public.get_home_feed(
  p_limit integer default 11,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns setof public.posts
language sql stable security invoker set search_path = '' as $$
  select p.* from public.posts p
  where (select auth.uid()) is not null
    and p.forum_id is null
    and (
      p.author_id = (select auth.uid())
      or exists (
        select 1 from public.follows f
        where f.follower_id = (select auth.uid())
          and f.following_id = p.author_id
      )
    )
    and (
      (p_before_created_at is null and p_before_id is null)
      or (
        p_before_created_at is not null and p_before_id is not null
        and (p.created_at, p.id) < (p_before_created_at, p_before_id)
      )
    )
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(p_limit, 11), 51));
$$;

revoke all on function public.get_home_feed(integer, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function public.get_home_feed(integer, timestamptz, uuid)
  to authenticated;
