import { Link } from "expo-router";
import Users from "lucide-react-native/icons/users";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { AppList } from "@/components/ui/app-list";
import type { ForumSummary } from "@/api/forums";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FeedbackState } from "@/components/ui/feedback-state";
import { Icon } from "@/components/ui/icon";
import { SafeAreaView } from "@/components/ui/safe-area-view";
import { Skeleton } from "@/components/ui/skeleton";
import { SearchInput } from "@/components/ui/search-input";
import { Text } from "@/components/ui/text";
import { ForumAvatar } from "@/features/forums/forum-avatar";
import { routes } from "@/lib/routes";
import { useAuthUser } from "@/providers/auth-provider";
import { useForums, usePopularForums } from "@/queries/forums";

type ForumFilter = "joined" | "your" | "popular";

export function ForumsScreen() {
  const user = useAuthUser();
  const forums = useForums(user?.id ?? "");
  const popular = usePopularForums(user?.id ?? "");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ForumFilter>("your");
  const allForums = forums.data ?? [];
  const visibleForums = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const source = filter === "popular" && !query ? (popular.data ?? []) : allForums;

    const filtered = source.filter((forum) => {
      if (
        filter === "joined" &&
        (!forum.isMember || forum.owner_id === user?.id)
      ) {
        return false;
      }
      if (filter === "your" && forum.owner_id !== user?.id) return false;
      if (!query) return true;
      return [forum.name, forum.description, forum.slug]
        .filter(Boolean)
        .some((value) => value?.toLocaleLowerCase().includes(query));
    });

    return filtered;
  }, [allForums, filter, popular.data, search, user?.id]);
  const usePopularFallback =
    filter !== "popular" &&
    !search.trim() &&
    visibleForums.length === 0 &&
    (!forums.isLoading || forums.isError);
  const listForums = usePopularFallback ? (popular.data ?? []) : visibleForums;
  const isLoading =
    (filter !== "popular" && forums.isLoading && !forums.isError) ||
    ((filter === "popular" || usePopularFallback) && popular.isLoading);
  const isError =
    filter === "popular" || usePopularFallback
      ? popular.isError
      : forums.isError;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["left", "right"]}>
      <AppList
        className="flex-1"
        contentWidth="standard"
        contentContainerClassName="px-2 py-3 md:py-6"
        contentGap={8}
        data={!isLoading && !isError ? listForums : []}
        keyExtractor={(forum) => forum.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View className="w-full gap-4 pb-3">
            <Text variant="muted" className="leading-5">
              Explore forums, share common experiences, and get real insights.
            </Text>

            <SearchInput
              accessibilityLabel="Search forums"
              placeholder="Search forums…"
              value={search}
              onChangeText={setSearch}
            />

            <View
              accessibilityRole="tablist"
              className="flex-row flex-wrap gap-2"
            >
              {(
                [
                  ["your", "Your"],
                  ["joined", "Joined"],
                  ["popular", "Popular"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: filter === value }}
                  size="sm"
                  variant={filter === value ? "default" : "outline"}
                  onPress={() => setFilter(value)}
                >
                  <Text>{label}</Text>
                </Button>
              ))}
            </View>

            {forums.isLoading && filter !== "popular" ? (
              <ForumListSkeleton />
            ) : null}
            {(filter === "popular" || usePopularFallback) &&
            popular.isLoading &&
            !forums.isLoading ? (
              <ForumListSkeleton />
            ) : null}
            {isError ? (
              <FeedbackState
                actionLabel="Retry"
                onAction={() => {
                  void forums.refetch();
                  if (filter === "popular" || usePopularFallback)
                    void popular.refetch();
                }}
                title="Couldn’t load forums."
                variant="error"
              />
            ) : null}
            {usePopularFallback && popular.data?.length ? (
              <Text className="font-semibold">Popular forums to explore</Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !isLoading && !isError ? (
            <FeedbackState
              description={
                allForums.length === 0 && filter !== "popular"
                  ? "Start a community around something you care about."
                  : undefined
              }
              title={getEmptyMessage({
                allForums,
                filter,
                search,
              })}
            />
          ) : undefined
        }
        renderItem={({ item }) => <ForumListItem forum={item} />}
      />
    </SafeAreaView>
  );
}

function getEmptyMessage({
  allForums,
  filter,
  search,
}: {
  allForums: ForumSummary[];
  filter: ForumFilter;
  search: string;
}) {
  if (allForums.length === 0) {
    return filter === "popular"
      ? search.trim()
        ? "No forums match your search"
        : "No active forums yet"
      : "No forums yet";
  }
  if (filter === "popular" && !search.trim()) return "No active forums yet";
  if (filter === "your" && !search.trim())
    return "You haven’t created any forums yet";
  if (filter === "joined" && !search.trim())
    return "You haven’t joined any forums yet";
  return "No forums match your search";
}

function ForumListItem({ forum }: { forum: ForumSummary }) {
  return (
    <Card className="w-full flex-row items-center gap-3 border-border bg-card p-3 shadow-none">
      <Link href={routes.forum(forum.id)} asChild>
        <Pressable
          accessibilityLabel={`Open ${forum.name} forum`}
          accessibilityRole="link"
          className="min-w-0 flex-1 flex-row items-center gap-3"
        >
          <ForumAvatar name={forum.name} imageUrl={forum.imageUrl} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="font-semibold" numberOfLines={1}>
              {forum.name}
            </Text>
            <Text
              className="text-xs leading-5"
              numberOfLines={2}
              variant="muted"
            >
              {forum.description?.trim() || "A public discussion forum."}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <Icon as={Users} className="size-3.5 text-muted-foreground" />
              <Text className="text-xs text-muted-foreground">
                {formatMemberCount(forum.memberCount)} members
                {forum.recentPostCount !== undefined
                  ? ` · ${forum.recentPostCount} posts this month`
                  : ""}
              </Text>
            </View>
          </View>
        </Pressable>
      </Link>
    </Card>
  );
}

function ForumListSkeleton() {
  return (
    <View accessibilityLabel="Loading forums" className="w-full gap-2">
      {["first", "second", "third"].map((key) => (
        <View
          key={key}
          className="w-full flex-row items-center gap-3 rounded-lg border border-border bg-card p-3"
        >
          <Skeleton className="size-12 shrink-0 rounded-lg" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-4/5" />
            <View className="flex-row items-center gap-1.5">
              <Skeleton className="size-3.5 shrink-0 rounded-full" />
              <Skeleton className="h-3 w-1/3" />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

function formatMemberCount(count: number) {
  return new Intl.NumberFormat(undefined, { notation: "compact" }).format(
    count,
  );
}
