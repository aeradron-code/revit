import { useQueryClient } from "@tanstack/react-query";
import { Link, router } from "expo-router";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import MessageCircleQuestion from "lucide-react-native/icons/message-circle-question-mark";
import Sparkles from "lucide-react-native/icons/sparkles";
import Star from "lucide-react-native/icons/star";
import Users from "lucide-react-native/icons/users";
import { RefreshControl, View } from "react-native";

import { AppList } from "@/components/ui/app-list";
import type { HomeFeedPost } from "@/api/feed";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FeedbackState } from "@/components/ui/feedback-state";
import { Icon } from "@/components/ui/icon";
import { SafeAreaView } from "@/components/ui/safe-area-view";
import { Text } from "@/components/ui/text";
import { AskPostCard } from "@/features/posts/ask-post-card";
import { PostFeedSkeleton } from "@/features/posts/post-feed-skeleton";
import { SharePostCard } from "@/features/posts/share-post-card";
import { queryKeys } from "@/lib/query/query-keys";
import { routes } from "@/lib/routes";
import { useAuth, useAuthUser } from "@/providers/auth-provider";
import { useHomeFeed, usePopularHomePosts } from "@/queries/feed";

export function HomeScreen() {
  const user = useAuthUser();
  const { profile } = useAuth();
  const feed = useHomeFeed(user?.id ?? "");
  const queryClient = useQueryClient();
  const feedPosts = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const canShowDiscovery =
    Boolean(user?.id) &&
    feedPosts.length === 0 &&
    !feed.isFetching &&
    !feed.isError;
  const popularPosts = usePopularHomePosts(
    user?.id ?? "",
    canShowDiscovery,
  );
  const popularFallback = canShowDiscovery
    ? (popularPosts.data ?? []).slice(0, 5)
    : [];
  const posts = [...feedPosts, ...popularFallback];
  const refreshFeed = () =>
    Promise.all([
      queryClient.resetQueries({
        queryKey: queryKeys.feed.home(user?.id ?? ""),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.feed.popular(user?.id ?? ""),
      }),
    ]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["left", "right"]}>
      <AppList
        contentWidth="post"
        contentContainerClassName="py-1 md:py-6"
        data={posts}
        keyExtractor={(post) => post.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponentStyle={{ marginBottom: 8 }}
        ItemSeparatorComponent={() => <View className="h-1" />}
        ListHeaderComponent={
          <FeedHeader
            avatarUrl={profile?.avatar_url ?? null}
            displayName={profile?.display_name ?? null}
            fallbackInitial={(profile?.display_name ?? user?.email ?? "Y")
              .trim()
              .charAt(0)
              .toUpperCase()}
            showFollowPrompt={canShowDiscovery}
          />
        }
        ListEmptyComponent={
          <FeedEmpty
            feed={feed}
            isLoadingPopular={popularPosts.isLoading}
          />
        }
        ListFooterComponent={<FeedFooter feed={feed} />}
        refreshControl={
          <RefreshControl
            refreshing={feed.isFetching && !feed.isFetchingNextPage}
            onRefresh={() => void refreshFeed()}
          />
        }
        renderItem={({ item, index }) =>
          index === feedPosts.length && popularFallback.length > 0 ? (
            <View className="gap-2">
              <Text className="px-2 pt-2 font-semibold">From the community</Text>
              <HomeFeedItem post={item} />
            </View>
          ) : (
            <HomeFeedItem post={item} />
          )
        }
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage)
            void feed.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
      />
    </SafeAreaView>
  );
}

function FeedHeader({
  avatarUrl,
  displayName,
  fallbackInitial,
  showFollowPrompt,
}: {
  avatarUrl: string | null;
  displayName: string | null;
  fallbackInitial: string;
  showFollowPrompt: boolean;
}) {
  return (
    <View className="gap-2">
      <View className="gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <Avatar
            alt={`${displayName ?? "Your"} avatar`}
            className="size-10 border border-border"
          >
            {avatarUrl ? (
              <AvatarImage
                accessibilityLabel={`${displayName ?? "Your"} avatar`}
                source={{ uri: avatarUrl }}
              />
            ) : null}
            <AvatarFallback>
              <Text className="font-semibold">{fallbackInitial || "Y"}</Text>
            </AvatarFallback>
          </Avatar>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="font-semibold">Share what’s on your mind</Text>
            <Text className="text-sm" variant="muted">
              Ask your circle or recommend a place.
            </Text>
          </View>
        </View>
        <View className="flex-row gap-2">
          <Link href={routes.createAsk} asChild>
            <Button className="flex-1 sm:flex-none" size="sm">
              <Icon as={MessageCircleQuestion} />
              <Text>Ask</Text>
            </Button>
          </Link>
          <Link href={routes.createShare} asChild>
            <Button className="flex-1 sm:flex-none" size="sm" variant="outline">
              <Icon as={Star} />
              <Text>Share</Text>
            </Button>
          </Link>
        </View>
      </View>
      {showFollowPrompt ? <FollowPeopleCard /> : null}
    </View>
  );
}

function FollowPeopleCard() {
  return (
    <View className="gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center">
      <View className="size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
        <Icon as={Users} className="size-5 text-primary" />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-semibold">Follow people to see their posts here</Text>
        <Text className="text-sm" variant="muted">
          Your Home also includes popular community posts while you build your circle.
        </Text>
      </View>
      <Link href={routes.discover} asChild>
        <Button className="sm:flex-none" size="sm" variant="outline">
          <Text>Find people</Text>
        </Button>
      </Link>
    </View>
  );
}

function HomeFeedItem({ post }: { post: HomeFeedPost }) {
  return post.post_type === "ASK" ? (
    <AskPostCard post={post} />
  ) : (
    <SharePostCard post={post} entity={post.entity} />
  );
}

function FeedEmpty({
  feed,
  isLoadingPopular,
}: {
  feed: ReturnType<typeof useHomeFeed>;
  isLoadingPopular: boolean;
}) {
  if (feed.isLoading || (feed.isFetching && !feed.isFetchingNextPage)) {
    return (
      <PostFeedSkeleton
        kinds={["ask", "share"]}
        mediaRows={[0, 1]}
        rows={2}
        gapClassName="gap-1 md:gap-2"
      />
    );
  }
  if (feed.isError) {
    return (
      <FeedbackState
        actionLabel="Retry"
        onAction={() => void feed.refetch()}
        title="Couldn’t load your feed."
        variant="error"
      />
    );
  }
  if (isLoadingPopular) {
    return (
      <PostFeedSkeleton
        kinds={["ask", "share"]}
        mediaRows={[0, 1]}
        rows={2}
        gapClassName="gap-1 md:gap-2"
      />
    );
  }
  return (
    <View className="gap-2">
      <View className="gap-3 rounded-lg border border-border bg-card p-4">
        <View className="flex-row items-center gap-2">
          <Icon as={Sparkles} className="size-4 text-primary" />
          <Text className="text-sm font-semibold">Revit Team prompt</Text>
        </View>
        <Text className="text-base font-semibold">
          What’s a local place you’d recommend to a friend?
        </Text>
        <Button className="self-start" onPress={() => router.push(routes.createShare)}>
          <Text>Share a place</Text>
        </Button>
      </View>
      <View className="items-start gap-3 rounded-lg border border-border bg-card p-4 shadow-none sm:flex-row sm:items-center">
        <View className="size-10 items-center justify-center rounded-md bg-accent">
          <Icon as={Sparkles} className="size-5 text-accent-foreground" />
        </View>
        <View className="min-w-0 flex-1 gap-1.5">
          <Text className="text-base font-bold">Your feed will appear here.</Text>
          <Text variant="muted" className="text-sm leading-5">
            Follow a few people and their Ask posts and ratings will land here.
          </Text>
        </View>
        <Button variant="secondary" onPress={() => router.push(routes.discover)}>
          <Text>Discover people</Text>
          <Icon as={ArrowRight} />
        </Button>
      </View>
    </View>
  );
}

function FeedFooter({ feed }: { feed: ReturnType<typeof useHomeFeed> }) {
  if (!feed.hasNextPage && !feed.isFetchingNextPage) return null;
  return (
    <View className="items-center py-2">
      <Button
        disabled={!feed.hasNextPage || feed.isFetchingNextPage}
        variant="outline"
        onPress={() => void feed.fetchNextPage()}
      >
        <Text>{feed.isFetchingNextPage ? "Loading…" : "Load more"}</Text>
      </Button>
    </View>
  );
}
