import MessageCircle from "lucide-react-native/icons/message-circle";
import Star from "lucide-react-native/icons/star";
import { View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { RatingStarsLoading } from "@/features/ratings/rating-stars-loading";

export function PostCardSkeleton({
  kind = "share",
  withMedia = false,
  mediaHeight,
}: {
  kind?: "ask" | "share";
  withMedia?: boolean;
  /** Optional height for loading contexts with a fixed vertical budget. */
  mediaHeight?: number;
}) {
  return (
    <View className="w-full gap-0 overflow-hidden rounded-none border-y border-border bg-card pb-0 pt-0 md:mx-auto md:max-w-[36rem] md:rounded-lg md:border">
      <View className="gap-1 px-3 py-2 md:pt-3">
        <View className="flex-row items-start justify-between gap-2">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <View className="min-w-0 flex-1 items-start gap-1">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </View>
          <Skeleton className="h-5 w-14 rounded-full" />
        </View>
      </View>

      <View className="w-full gap-2 px-0">
        {kind === "share" ? (
          <View className="mx-1 self-stretch flex-row items-center gap-3 rounded-lg border border-border bg-elevated p-2 md:mx-2">
            <Skeleton className="size-14 shrink-0 rounded-md bg-selected md:size-16" />
            <View className="min-w-0 flex-1 gap-1">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
              <View className="flex-row items-center gap-1.5">
                <RatingStarsLoading starSize={13} gap={2} readOnly />
                <Skeleton className="h-3 w-8" />
              </View>
            </View>
          </View>
        ) : null}

        <View className="gap-2">
          <View className="gap-1 px-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/5" />
          </View>
        </View>
        {withMedia ? (
          <Skeleton
            className="w-full rounded-md"
            style={
              mediaHeight === undefined
                ? { aspectRatio: 1 }
                : { height: mediaHeight }
            }
          />
        ) : null}
      </View>
      <View className="w-full flex-col items-start px-0">
        <View className="flex-row items-start p-2">
          <View className="flex-1 flex-row items-center gap-1">
            <View className="min-h-10 flex-row items-center gap-1.5 rounded-md px-3">
              <Icon as={Star} className="size-4 text-muted-foreground" />
              <Skeleton className="h-3 w-8" />
            </View>
            <View className="h-8 flex-row items-center gap-1.5 rounded-md px-2">
              <Icon
                as={MessageCircle}
                className="size-4 text-muted-foreground"
              />
              <Skeleton className="h-3 w-6" />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

export function PostFeedSkeleton({
  kinds,
  mediaRows = [0],
  rows = 3,
  gapClassName = "gap-3",
}: {
  kinds?: readonly ("ask" | "share")[];
  /** Zero-based skeleton rows that include a media placeholder. */
  mediaRows?: readonly number[];
  rows?: number;
  gapClassName?: string;
}) {
  const defaultRowKinds = ["share", "share", "ask", "share", "ask"] as const;
  const rowKeys = ["first", "second", "third", "fourth", "fifth"].slice(
    0,
    rows,
  );

  return (
    <View
      accessibilityLabel="Loading posts"
      className={`w-full ${gapClassName}`}
    >
      {rowKeys.map((key, index) => (
        <PostCardSkeleton
          key={key}
          kind={kinds?.[index] ?? defaultRowKinds[index] ?? "share"}
          withMedia={mediaRows.includes(index)}
        />
      ))}
    </View>
  );
}
