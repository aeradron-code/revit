import { Link } from "expo-router";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, View } from "react-native";

import type { Entity } from "@/api/entities";
import type { SharePostWithDetails } from "@/api/shares";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { InlineCommentDrawer } from "@/features/comments/inline-comment-drawer";
import { PostRatingControl } from "@/features/ratings/post-rating-control";
import { StarRating } from "@/features/ratings/star-rating";
import { routes } from "@/lib/routes";

import { PostEngagementActions } from "./post-engagement-actions";
import { PostBodyPreview } from "./post-body-preview";
import { PostMediaGallery } from "./post-media-gallery";
import { PostAuthorHeader } from "./post-author-header";

type SharePostCardProps = {
  canInteract?: boolean;
  isDetail?: boolean;
  post: SharePostWithDetails;
  entity: Entity;
};

export function SharePostCard({
  canInteract = true,
  isDetail = false,
  post,
  entity,
}: SharePostCardProps) {
  const [expandedDrawer, setExpandedDrawer] = useState<
    "comments" | "rating" | null
  >(null);
  const commentsExpanded = expandedDrawer === "comments";
  const ratingExpanded = expandedDrawer === "rating";
  const postHref = post.forum_id
    ? routes.forumPost(post.forum_id, post.id)
    : routes.post(post.id);
  const postContent = (
    <View className="gap-2">
      <PostBodyPreview body={post.body} href={postHref} isDetail={isDetail} />
      {isDetail ? (
        <PostMediaGallery media={post.media} />
      ) : (
        <Link href={postHref} asChild>
          <Pressable className="active:opacity-90">
            <PostMediaGallery media={post.media} />
          </Pressable>
        </Link>
      )}
    </View>
  );

  return (
    <Card className="w-full gap-0 overflow-hidden rounded-none border-x-0 pb-0 pt-0 md:mx-auto md:max-w-[36rem] md:rounded-lg md:border">
      <CardHeader className="md:pt-3 py-2">
        <PostAuthorHeader
          author={post.author}
          createdAt={post.created_at}
          postId={post.id}
          trailingContent={
            <Badge className="rounded-full px-2 py-0.5" variant="default">
              <Text className="text-[9px] font-semibold">SHARE</Text>
            </Badge>
          }
        />
      </CardHeader>
      <CardContent className="gap-2 px-0">
        <Link href={routes.entity(entity.id)} asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`View ${entity.name}, ${entity.category.label}, rated ${post.ratingScore.toFixed(1)} out of 5 stars`}
            className="mx-1 self-stretch flex-row items-center gap-3 rounded-lg border border-border bg-elevated p-2 md:mx-2"
          >
            <ShareEntityImage
              key={entity.image_url ?? entity.id}
              imageUrl={entity.image_url}
              name={entity.name}
            />
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-sm font-semibold" numberOfLines={1}>
                {entity.name}
              </Text>
              <Text className="text-xs" variant="muted" numberOfLines={1}>
                {[entity.category.label, entity.locality]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <StarRating
                  value={post.ratingScore}
                  readOnly
                  allowHalf
                  animated={false}
                  starSize={13}
                  gap={2}
                />
                <Text className="text-xs font-medium">
                  {post.ratingScore.toFixed(1)}
                </Text>
              </View>
            </View>
          </Pressable>
        </Link>
        {postContent}
      </CardContent>

      <CardFooter className="flex-col items-start w-full px-0">
        <View className="flex-row items-start p-2">
          <PostEngagementActions
            commentsExpanded={!isDetail && commentsExpanded}
            canInteract={canInteract}
            forumId={post.forum_id}
            isDetail={isDetail}
            onCommentPress={
              isDetail
                ? undefined
                : () =>
                    setExpandedDrawer((drawer) =>
                      drawer === "comments" ? null : "comments",
                    )
            }
            onRatingPress={() =>
              setExpandedDrawer((drawer) =>
                drawer === "rating" ? null : "rating",
              )
            }
            postId={post.id}
            ratingExpanded={ratingExpanded}
            engagement={post.engagement}
          />
        </View>
        {ratingExpanded && canInteract ? (
          <PostRatingControl
            onClose={() => setExpandedDrawer(null)}
            postId={post.id}
          />
        ) : null}
        {!isDetail && commentsExpanded && canInteract ? (
          <InlineCommentDrawer postId={post.id} />
        ) : null}
      </CardFooter>
    </Card>
  );
}

function ShareEntityImage({
  imageUrl,
  name,
}: {
  imageUrl: string | null;
  name: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <View className="size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-selected md:size-16">
      {imageUrl && !failed ? (
        <Image
          accessibilityLabel={`${name} photo`}
          contentFit="cover"
          source={{ uri: imageUrl }}
          style={{ width: "100%", height: "100%" }}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text
          accessibilityLabel={`${name} image placeholder`}
          className="text-2xl font-semibold text-primary"
        >
          {name.trim().slice(0, 1).toUpperCase() || "F"}
        </Text>
      )}
    </View>
  );
}
