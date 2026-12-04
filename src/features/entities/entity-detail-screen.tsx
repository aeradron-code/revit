import { Image } from "expo-image";
import { Link, router, Stack, useLocalSearchParams } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import MapPin from "lucide-react-native/icons/map-pin";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  useWindowDimensions,
  View,
} from "react-native";
import { API_ERROR_MESSAGES } from "@/api/errors";
import type { SharePostWithDetails } from "@/api/shares";
import { AppHeader } from "@/components/navigation/app-header";
import { AppList } from "@/components/ui/app-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FeedbackState } from "@/components/ui/feedback-state";
import { Icon } from "@/components/ui/icon";
import { pageContainerClassName } from "@/components/ui/page-layout";
import { PageListContainer } from "@/components/ui/page-list-container";
import { SafeAreaView } from "@/components/ui/safe-area-view";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { ProfileMessageScreen } from "@/features/profile/profile-state-screen";
import { RatingStarsLoading } from "@/features/ratings/rating-stars-loading";
import { StarRating } from "@/features/ratings/star-rating";
import { SafetyOptionsMenu } from "@/features/safety/safety-options-menu";
import { routes } from "@/lib/routes";
import { useAuthUser } from "@/providers/auth-provider";
import { useDeleteEntity, useEntity, useEntityUsage } from "@/queries/entities";
import {
  useEntityRatingSummary,
  useSharePostsByEntity,
} from "@/queries/shares";
export function EntityDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const entityId = Array.isArray(params.id) ? params.id[0] : (params.id ?? "");
  const entity = useEntity(entityId);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace(routes.discover);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      <Stack.Screen
        options={{
          header: () => (
            <AppHeader showAccountActions title="Find" onBack={goBack} />
          ),
        }}
      />
      {!entityId || entity.isLoading ? <EntityDetailLoading /> : null}
      {entity.isError ? (
        <ProfileMessageScreen
          edges={[]}
          title="Find unavailable"
          description="We couldn’t load this find. Check your connection and try again."
          action={() => void entity.refetch()}
        />
      ) : null}
      {entityId && !entity.isLoading && !entity.isError && !entity.data ? (
        <ProfileMessageScreen
          edges={[]}
          title="Find not found"
          description="This find may have been removed or is no longer available."
        />
      ) : null}
      {entity.data ? <EntityDetails entityId={entityId} /> : null}
    </SafeAreaView>
  );
}

function EntityDetails({ entityId }: { entityId: string }) {
  const { width } = useWindowDimensions();
  const horizontal = width >= 900;
  const entity = useEntity(entityId);
  const user = useAuthUser();
  const deleteEntity = useDeleteEntity(entityId);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const summary = useEntityRatingSummary(entityId);
  const posts = useSharePostsByEntity(entityId);
  const sharePosts = useMemo(
    () => posts.data?.pages.flatMap((page) => page.items) ?? [],
    [posts.data],
  );
  const entityData = entity.data;
  const usage = useEntityUsage(
    entityId,
    Boolean(user?.id && entityData?.created_by === user.id),
  );
  const isFindInUse =
    usage.data?.isUsed === true ||
    deleteEntity.error?.message === API_ERROR_MESSAGES.FIND_IN_USE;

  if (!entityData) return null;

  return (
    <>
      <AppList
        className="flex-1"
        contentWidth="wide"
        contentContainerClassName="py-1 md:px-6 md:py-6"
        data={sharePosts}
        keyExtractor={(post) => post.id}
        ListHeaderComponent={
          <View className="gap-6 pb-2">
            <View
              className="gap-4 rounded-lg border border-border bg-card p-4 md:p-6"
              style={{
                flexDirection: horizontal ? "row" : "column",
                alignItems: horizontal ? "center" : "stretch",
              }}
            >
              <FindImage
                key={entityData.image_url ?? entityData.id}
                url={entityData.image_url}
                name={entityData.name}
                horizontal={horizontal}
              />
              <View className="min-w-0 flex-1 gap-3">
                <View className="gap-1">
                  <View className="self-start rounded-full bg-muted px-3 py-1">
                    <Text variant="muted" className="text-sm font-medium">
                      {entityData.category.label}
                    </Text>
                  </View>
                  <Text variant="h1" className="text-left">
                    {entityData.name}
                  </Text>
                  {formatEntityLocation(entityData) ? (
                    <View className="flex-row items-center gap-1.5">
                      <Icon
                        as={MapPin}
                        className="size-4 text-muted-foreground"
                      />
                      <Text variant="muted" className="text-sm">
                        {formatEntityLocation(entityData)}
                      </Text>
                    </View>
                  ) : null}
                  {entityData.description ? (
                    <Text>{entityData.description}</Text>
                  ) : null}
                </View>
                <View className="gap-3">
                  <View className="flex-row flex-wrap items-center justify-between gap-3">
                    <View
                      accessible
                      accessibilityRole="text"
                      accessibilityLabel={
                        summary.isLoading || summary.isError
                          ? "Average rating unavailable"
                          : `Average rating ${summary.data?.averageScore?.toFixed(1) ?? "not rated"} out of 5, ${summary.data?.ratingCount ?? 0} ${(summary.data?.ratingCount ?? 0) === 1 ? "rating" : "ratings"}`
                      }
                      className="flex-row flex-wrap items-center gap-2"
                    >
                      {summary.isLoading ? (
                        <RatingStarsLoading starSize={20} gap={2} />
                      ) : (
                        <StarRating
                          value={summary.data?.averageScore ?? null}
                          readOnly
                          allowHalf
                          animated={false}
                          starSize={20}
                          gap={2}
                          accessibilityLabel={
                            summary.data?.averageScore === null ||
                            summary.data?.averageScore === undefined
                              ? "No rating yet"
                              : `Average ${summary.data.averageScore.toFixed(1)} out of 5 stars`
                          }
                        />
                      )}
                      <Text className="text-2xl font-semibold">
                        {summary.isLoading || summary.isError
                          ? "—"
                          : (summary.data?.averageScore?.toFixed(1) ?? "—")}
                      </Text>
                      <Text variant="muted" className="pb-0.5 text-sm">
                        {summary.isLoading || summary.isError
                          ? "ratings"
                          : `${summary.data?.ratingCount ?? 0} ${(summary.data?.ratingCount ?? 0) === 1 ? "rating" : "ratings"}`}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Button
                        onPress={() =>
                          router.push({
                            pathname: routes.createShare,
                            params: { entityId },
                          })
                        }
                      >
                        <Text>Rate this find</Text>
                      </Button>
                      <SafetyOptionsMenu
                        ownerId={entityData.created_by}
                        targetId={entityData.id}
                        targetLabel="find"
                        targetType="entity"
                      />
                      {user?.id && entityData.created_by === user.id ? (
                        <Button
                          accessibilityLabel="Delete find"
                          disabled={
                            deleteEntity.isPending ||
                            usage.isLoading ||
                            usage.isError ||
                            isFindInUse
                          }
                          size="icon"
                          variant="destructive"
                          className="size-11 p-0"
                          onPress={() => setIsDeleteOpen(true)}
                        >
                          <Icon as={Trash2} className="size-4 text-white" />
                        </Button>
                      ) : null}
                    </View>
                  </View>
                  {user?.id === entityData.created_by && isFindInUse ? (
                    <Text className="text-sm" variant="muted">
                      This find is used in a post or Pick and can’t be deleted.
                    </Text>
                  ) : null}
                  {user?.id === entityData.created_by && usage.isError ? (
                    <FeedbackState
                      actionLabel="Retry"
                      onAction={() => void usage.refetch()}
                      title="Couldn’t check whether this find is in use."
                      variant="error"
                    />
                  ) : null}
                </View>
                {summary.isError ? (
                  <FeedbackState
                    actionLabel="Retry"
                    className="w-full"
                    onAction={() => void summary.refetch()}
                    title="Couldn’t load rating details."
                    variant="error"
                  />
                ) : null}
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          <PageListContainer width="feed">
            {posts.isLoading ? (
              <View className="gap-2">
                <RatingRowSkeleton />
                <RatingRowSkeleton />
              </View>
            ) : null}
            {posts.isError ? (
              <FeedbackState
                actionLabel="Retry"
                onAction={() => void posts.refetch()}
                title="Couldn’t load ratings."
                variant="error"
              />
            ) : null}
            {!posts.isLoading && !posts.isError ? (
              <FeedbackState
                description="Be the first to share your experience."
                title="No ratings yet"
              />
            ) : null}
          </PageListContainer>
        }
        ListFooterComponent={
          posts.hasNextPage ? (
            <PageListContainer width="feed" className="py-2">
              <Button
                disabled={posts.isFetchingNextPage}
                variant="outline"
                className="self-center"
                onPress={() => void posts.fetchNextPage()}
              >
                <Text>
                  {posts.isFetchingNextPage ? "Loading…" : "Load more ratings"}
                </Text>
              </Button>
            </PageListContainer>
          ) : undefined
        }
        renderItem={({ item }) => (
          <PageListContainer width="feed">
            <RatingRow post={item} />
          </PageListContainer>
        )}
        refreshControl={
          <RefreshControl
            refreshing={
              entity.isRefetching || summary.isRefetching || posts.isRefetching
            }
            onRefresh={() =>
              void Promise.all([
                entity.refetch(),
                summary.refetch(),
                posts.refetch(),
              ])
            }
          />
        }
      />
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this find?</DialogTitle>
            <DialogDescription>
              {usage.isLoading
                ? "Checking whether this find is used…"
                : usage.isError
                  ? "Couldn’t check whether this find is in use. Retry the check before deleting."
                  : isFindInUse
                    ? "This find is used in a post or Pick. Remove those references before deleting it."
                    : "This permanently deletes the find."}
            </DialogDescription>
          </DialogHeader>
          {usage.isError ? (
            <FeedbackState
              actionLabel="Retry"
              onAction={() => void usage.refetch()}
              title="Couldn’t check whether this find is in use."
              variant="error"
            />
          ) : null}
          {deleteEntity.isError && !isFindInUse ? (
            <Text className="text-destructive">
              {deleteEntity.error.message}
            </Text>
          ) : null}
          <DialogFooter>
            <Button variant="secondary" onPress={() => setIsDeleteOpen(false)}>
              <Text>Cancel</Text>
            </Button>
            <Button
              variant="destructive"
              disabled={
                deleteEntity.isPending ||
                usage.isLoading ||
                usage.isError ||
                isFindInUse
              }
              onPress={() =>
                void deleteEntity
                  .mutateAsync()
                  .then(() => router.replace(routes.discover))
                  .catch(() => void usage.refetch())
              }
            >
              <Text>
                {deleteEntity.isPending ? "Deleting…" : "Delete find"}
              </Text>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FindImage({
  url,
  name,
  horizontal,
}: {
  url: string | null;
  name: string;
  horizontal: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const placeholder = !url || failed;
  const dimensions = {
    width: horizontal ? 160 : ("100%" as const),
    height: horizontal ? 160 : 192,
  };
  if (placeholder) {
    return (
      <View
        accessibilityLabel={`${name} image placeholder`}
        className="items-center justify-center rounded-lg bg-selected"
        style={dimensions}
      >
        <Text className="text-5xl font-semibold text-primary">
          {name.trim().slice(0, 1).toUpperCase() || "F"}
        </Text>
      </View>
    );
  }
  return (
    <View style={dimensions} className="overflow-hidden rounded-lg">
      <Image
        source={{ uri: url }}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        onError={() => setFailed(true)}
        accessibilityLabel={`${name} photo`}
      />
    </View>
  );
}

function RatingRow({ post }: { post: SharePostWithDetails }) {
  const initials = (post.author.display_name ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const date = new Date(post.created_at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <Link href={routes.post(post.id)} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`View ${post.author.display_name}'s rating of ${post.ratingScore} out of 5 stars and post`}
        className="w-full flex-row flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4 active:opacity-70"
      >
        <Avatar
          alt={`${post.author.display_name}'s avatar`}
          className="size-10"
        >
          {post.author.avatar_url ? (
            <AvatarImage source={{ uri: post.author.avatar_url }} />
          ) : null}
          <AvatarFallback>
            <Text className="font-semibold">{initials}</Text>
          </AvatarFallback>
        </Avatar>
        <View className="min-w-0 flex-1">
          <Text className="font-semibold" numberOfLines={1}>
            {post.author.display_name}
          </Text>
          <Text variant="muted" className="text-xs" numberOfLines={1}>
            @{post.author.username} · {date}
          </Text>
        </View>
        <StarRating
          value={post.ratingScore}
          readOnly
          animated={false}
          starSize={18}
          gap={2}
          accessibilityLabel={`${post.ratingScore} out of 5 stars`}
        />
        <View className="flex-row items-center gap-1">
          <Text className="text-sm font-semibold text-primary">View post</Text>
          <Icon as={ChevronRight} className="size-4 text-primary" />
        </View>
      </Pressable>
    </Link>
  );
}

function RatingRowSkeleton() {
  return (
    <View className="w-full flex-row flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4">
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <View className="min-w-0 flex-1 gap-1">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3 w-3/5" />
      </View>
      <RatingStarsLoading starSize={18} gap={2} />
      <View className="flex-row items-center gap-1">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="size-4 rounded-sm" />
      </View>
    </View>
  );
}

function EntityDetailLoading() {
  const { width } = useWindowDimensions();
  const horizontal = width >= 900;

  return (
    <View
      className={pageContainerClassName("wide", "px-2 py-1 md:px-6 md:py-6")}
    >
      <View
        className={`gap-4 rounded-lg border border-border bg-card md:gap-6 ${
          horizontal ? "flex-row p-6" : "p-4"
        }`}
      >
        <Skeleton
          className={`rounded-lg ${horizontal ? "h-64 w-2/5" : "h-56 w-full"}`}
        />
        <View className="min-w-0 flex-1 gap-3">
          <View className="gap-1">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-9 w-3/5" />
            <Skeleton className="h-4 w-4/5" />
            <View className="gap-1">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </View>
          </View>
          <View className="flex-row flex-wrap items-center justify-between gap-3 pt-2">
            <View className="flex-row items-center gap-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-7 w-12" />
            </View>
            <Skeleton className="h-11 w-32 rounded-md" />
          </View>
        </View>
      </View>
    </View>
  );
}

function formatEntityLocation(entity: {
  address_line_1: string | null;
  address_line_2: string | null;
  state: string | null;
  country: string | null;
  postal_code: string | null;
  locality: string | null;
  district: string | null;
}) {
  return [
    entity.address_line_1,
    entity.address_line_2,
    entity.locality,
    entity.district,
    entity.state,
    entity.postal_code,
    entity.country,
  ]
    .filter(Boolean)
    .join(", ");
}
