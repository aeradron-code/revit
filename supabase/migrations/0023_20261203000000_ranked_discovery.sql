-- Ranked discovery is derived from live community activity. No editorial list
-- or client-controlled popularity fields are stored.

create function public.get_popular_posts(p_limit integer default 5)
returns setof public.posts
language sql stable security invoker set search_path = '' as $$
  with share_metrics as (
    select p.id, p.created_at,
      avg(r.score)::numeric as average_score,
      count(r.post_id)::bigint as rating_count
    from public.posts p
    join public.ratings r on r.post_id = p.id
    where p.forum_id is null and p.post_type = 'SHARE'
      and not private.is_blocked_between((select auth.uid()), p.author_id)
    group by p.id, p.created_at
    having count(r.post_id) >= 2
  ), ranked_shares as (
    select id, row_number() over (
      order by
        ((rating_count::numeric / (rating_count + 3)) * average_score
          + (3::numeric / (rating_count + 3)) * 3.5) desc,
        rating_count desc, created_at desc, id desc
    ) as position
    from share_metrics
  ), ask_metrics as (
    select p.id, p.created_at,
      count(c.id) filter (where c.created_at >= now() - interval '30 days')::bigint as recent_reply_count,
      max(c.created_at) as last_reply_at
    from public.posts p
    join public.comments c on c.post_id = p.id
    where p.forum_id is null and p.post_type = 'ASK'
      and c.created_at >= now() - interval '30 days'
      and not private.is_blocked_between((select auth.uid()), p.author_id)
    group by p.id, p.created_at
  ), ranked_asks as (
    select id, row_number() over (
      order by recent_reply_count desc, last_reply_at desc, created_at desc, id desc
    ) as position
    from ask_metrics
  ), selected as (
    select id, position * 2 - 1 as display_position from ranked_shares where position <= 3
    union all
    select id, position * 2 as display_position from ranked_asks where position <= 2
    union all
    select id, 5 + position as display_position from ranked_shares where position > 3
    union all
    select id, 5 + position as display_position from ranked_asks where position > 2
  )
  select p.* from selected s
  join public.posts p on p.id = s.id
  order by s.display_position
  limit greatest(1, least(coalesce(p_limit, 5), 5));
$$;
revoke all on function public.get_popular_posts(integer) from public, anon, authenticated;
grant execute on function public.get_popular_posts(integer) to authenticated;

create function public.get_popular_forums(p_limit integer default 3)
returns table (
  id uuid, owner_id uuid, slug text, name text, description text, rules text,
  image_path text, cover_image_path text, created_at timestamptz,
  updated_at timestamptz, member_count bigint, is_member boolean,
  recent_post_count bigint, active_member_count bigint
)
language sql stable security invoker set search_path = '' as $$
  select f.id, f.owner_id, f.slug, f.name, f.description, f.rules,
    f.image_path, f.cover_image_path, f.created_at, f.updated_at,
    (select count(*) from public.forum_memberships m where m.forum_id = f.id),
    exists (select 1 from public.forum_memberships m
      where m.forum_id = f.id and m.user_id = (select auth.uid())),
    count(p.id) filter (where p.created_at >= now() - interval '30 days'),
    count(distinct p.author_id) filter (where p.created_at >= now() - interval '30 days')
  from public.forums f
  left join public.posts p on p.forum_id = f.id
  where not private.is_blocked_between((select auth.uid()), f.owner_id)
  group by f.id
  order by
    count(p.id) filter (where p.created_at >= now() - interval '30 days') desc,
    count(distinct p.author_id) filter (where p.created_at >= now() - interval '30 days') desc,
    (select count(*) from public.forum_memberships m where m.forum_id = f.id) desc,
    f.created_at desc, f.id desc
  limit greatest(1, least(coalesce(p_limit, 3), 3));
$$;
revoke all on function public.get_popular_forums(integer) from public, anon, authenticated;
grant execute on function public.get_popular_forums(integer) to authenticated;

create function public.get_popular_picks(p_limit integer default 3)
returns table (
  id uuid, author_id uuid, pick_type public.pick_type, title text,
  description text, created_at timestamptz, updated_at timestamptz,
  author jsonb, image_previews jsonb, is_followed boolean,
  follower_count bigint
)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.author_id, p.pick_type, p.title, p.description,
    p.created_at, p.updated_at,
    jsonb_build_object('id', a.id, 'username', a.username,
      'display_name', a.display_name, 'avatar_url', a.avatar_url, 'bio', a.bio),
    coalesce((select jsonb_agg(jsonb_build_object('entity_id', preview.entity_id,
      'image_url', preview.image_url) order by preview.position)
      from (select i.entity_id, i.position, e.image_url from public.pick_items i
        join public.entities e on e.id = i.entity_id
        where i.pick_id = p.id and e.image_url is not null
        order by i.position limit 3) preview), '[]'::jsonb),
    exists (select 1 from public.pick_follows pf
      where pf.pick_id = p.id and pf.user_id = (select auth.uid())),
    (select count(*) from public.pick_follows pf where pf.pick_id = p.id)
  from public.picks p
  join public.profiles a on a.id = p.author_id
  where (select auth.uid()) is not null
    and not private.is_blocked_between((select auth.uid()), p.author_id)
    and exists (select 1 from public.pick_items i where i.pick_id = p.id)
  order by (select count(*) from public.pick_follows pf where pf.pick_id = p.id) desc,
    p.updated_at desc, p.id desc
  limit greatest(1, least(coalesce(p_limit, 3), 3));
$$;
revoke all on function public.get_popular_picks(integer) from public, anon, authenticated;
grant execute on function public.get_popular_picks(integer) to authenticated;
