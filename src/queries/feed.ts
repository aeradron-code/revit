import {
  type InfiniteData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import {
  getHomeFeed,
  getPopularHomePosts,
  getProfilePostsByAuthor,
  type HomeFeedCursor,
  type HomeFeedPage,
  type ProfilePostsPage,
} from "@/api/feed";
import { queryKeys } from "@/lib/query/query-keys";

export function useHomeFeed(viewerId: string) {
  const initialCursor: HomeFeedCursor | undefined = undefined;
  return useInfiniteQuery<
    HomeFeedPage,
    Error,
    InfiniteData<HomeFeedPage>,
    ReturnType<typeof queryKeys.feed.home>,
    HomeFeedCursor | undefined
  >({
    enabled: viewerId.length > 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: initialCursor,
    queryFn: ({ pageParam, signal }) => getHomeFeed(pageParam, signal),
    queryKey: queryKeys.feed.home(viewerId),
  });
}

export function usePopularHomePosts(viewerId: string, enabled: boolean) {
  return useQuery({
    enabled: viewerId.length > 0 && enabled,
    queryFn: ({ signal }) => getPopularHomePosts(signal),
    queryKey: queryKeys.feed.popular(viewerId),
  });
}

export function useProfilePostsByAuthor(authorId: string) {
  return useInfiniteQuery<
    ProfilePostsPage,
    Error,
    InfiniteData<ProfilePostsPage>,
    ReturnType<typeof queryKeys.posts.byAuthor>,
    number
  >({
    enabled: authorId.length > 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      getProfilePostsByAuthor(authorId, pageParam, signal),
    queryKey: queryKeys.posts.byAuthor(authorId),
  });
}
