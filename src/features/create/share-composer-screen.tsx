import { randomUUID } from "expo-crypto";
import type * as ImagePicker from "expo-image-picker";
import { router, Stack, useLocalSearchParams } from "expo-router";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import MapPin from "lucide-react-native/icons/map-pin";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { Entity } from "@/api/entities";
import { API_ERROR_MESSAGES, normalizeApiError } from "@/api/errors";
import type { AskCreationAttempt } from "@/api/posts";
import { ImagePickerCarousel } from "@/components/media/image-picker-carousel";
import { AppHeader } from "@/components/navigation/app-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FeedbackState } from "@/components/ui/feedback-state";
import { Icon } from "@/components/ui/icon";
import { KeyboardAwareScrollView } from "@/components/ui/keyboard-aware-scroll-view";
import { pageContainerClassName } from "@/components/ui/page-layout";
import { SafeAreaView } from "@/components/ui/safe-area-view";
import { SearchInput } from "@/components/ui/search-input";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { PostRecoveryGate } from "@/features/create/post-recovery-gate";
import {
  canPublishShare,
  initializeShareDraft,
} from "@/features/create/share-draft";
import { FindSearchSkeleton } from "@/features/entities/find-search-skeleton";
import { RatingStarsLoading } from "@/features/ratings/rating-stars-loading";
import { StarRating } from "@/features/ratings/star-rating";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { selectionFeedback, successFeedback } from "@/lib/feedback";
import { routes } from "@/lib/routes";
import { useAuthUser } from "@/providers/auth-provider";
import { useResolvePostRecovery } from "@/queries/creation-recovery";
import {
  useEntity,
  useEntityCategories,
  useEntitySearch,
} from "@/queries/entities";
import {
  useCreateShareRating,
  useMyEntityRating,
  useUpdateShareRating,
} from "@/queries/shares";

const MAX_IMAGES = 3;

export function ShareComposerScreen() {
  const user = useAuthUser();
  if (!user) return null;
  return (
    <PostRecoveryGate
      key={user.id}
      userId={user.id}
      kinds={["GLOBAL_SHARE"]}
      closeRoute={routes.create}
    >
      <ShareComposerForm key={user.id} userId={user.id} />
    </PostRecoveryGate>
  );
}

function ShareComposerForm({ userId }: { userId: string }) {
  const { entityId } = useLocalSearchParams<{ entityId?: string }>();
  const [search, setSearch] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [entity, setEntity] = useState<Entity | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const initializedEntityId = useRef<string | null>(null);
  const dirtyFields = useRef({ score: false, body: false });
  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [uncertain, setUncertain] = useState(false);
  const [checking, setChecking] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const attempt = useRef<(AskCreationAttempt & { signature: string }) | null>(
    null,
  );
  const publishInFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const entityFromRoute = useEntity(entityId ?? "");
  const categories = useEntityCategories();
  const debouncedSearch = useDebouncedValue(search);
  const isDebouncing = search.trim() !== debouncedSearch.trim();
  const results = useEntitySearch(
    categorySlug ? debouncedSearch : "",
    categorySlug || undefined,
  );
  const resolvePostRecovery = useResolvePostRecovery();
  const existingRating = useMyEntityRating(entity?.id ?? "", userId);
  const createRating = useCreateShareRating();
  const updateRating = useUpdateShareRating(
    existingRating.data?.postId ?? "",
    entity?.id ?? "",
    userId,
  );
  const isUpdating = Boolean(existingRating.data) && !uncertain;
  const isSaving = createRating.isPending || updateRating.isPending;
  const mutationError = isUpdating ? updateRating.error : createRating.error;
  const canPublish = canPublishShare({
    signedIn: Boolean(userId),
    hasEntity: Boolean(entity),
    score,
    saving: isSaving || checking,
    ratingLookupSucceeded: existingRating.isSuccess,
    ratingLookupFailed: existingRating.isError,
  });

  useEffect(() => {
    if (entity || !entityFromRoute.data) return;
    setEntity(entityFromRoute.data);
    setCategorySlug(entityFromRoute.data.category.slug);
  }, [entity, entityFromRoute.data]);

  useEffect(() => {
    if (
      uncertain ||
      !entity ||
      !existingRating.isSuccess ||
      initializedEntityId.current === entity.id
    )
      return;
    const initial = initializeShareDraft(
      { score, body },
      existingRating.data,
      dirtyFields.current,
    );
    initializedEntityId.current = entity.id;
    setScore(initial.score);
    setBody(initial.body);
  }, [
    existingRating.data,
    existingRating.isSuccess,
    entity,
    score,
    body,
    uncertain,
  ]);

  const selectEntity = (nextEntity: Entity) => {
    selectionFeedback();
    initializedEntityId.current = null;
    dirtyFields.current = { score: false, body: false };
    setEntity(nextEntity);
    setCategorySlug(nextEntity.category.slug);
    setSearch("");
    setScore(null);
    setBody("");
    setImages([]);
  };

  const clearEntity = () => {
    initializedEntityId.current = null;
    dirtyFields.current = { score: false, body: false };
    setEntity(null);
    router.setParams({ entityId: undefined });
  };

  const closeComposer = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace(routes.create);
  };

  const publish = async () => {
    if (!userId || !entity || !score || !canPublish || publishInFlight.current)
      return;
    publishInFlight.current = true;
    const signature = JSON.stringify([
      entity.id,
      score,
      body,
      images.map((image) => image.uri),
    ]);
    if (
      !isUpdating &&
      (!attempt.current ||
        (!uncertain && attempt.current.signature !== signature))
    ) {
      attempt.current = { id: randomUUID(), signature };
    }
    const current = attempt.current;
    setLookupMessage(null);

    try {
      if (!isUpdating && !current) throw new Error("Missing creation attempt");
      const post = isUpdating
        ? await updateRating.mutateAsync({ body, score })
        : current &&
          (await createRating.mutateAsync({
            authorId: userId,
            attempt: current,
            body,
            entityId: entity.id,
            images: images.map((image) => ({
              file: image.file,
              fileName: image.fileName,
              fileSize: image.fileSize,
              mimeType: image.mimeType,
              uri: image.uri,
            })),
            score,
          }));

      if (mounted.current && post) {
        successFeedback();
        router.replace(routes.post(post.id));
      }
    } catch {
      // The API error is kept on-screen so the user can retry.
      if (mounted.current && !isUpdating)
        setUncertain(Boolean(current?.outcomeUncertain));
    } finally {
      publishInFlight.current = false;
    }
  };

  const checkOutcome = async () => {
    const current = attempt.current;
    if (!current || publishInFlight.current) return;
    publishInFlight.current = true;
    setChecking(true);
    setLookupMessage(null);
    try {
      const result = await resolvePostRecovery.mutateAsync({
        userId,
        operationId: current.id,
        kind: "GLOBAL_SHARE",
      });
      if (result.status === "inconclusive") {
        if (mounted.current)
          setLookupMessage(
            "The result is not available yet. Retry publishing or check again.",
          );
        return;
      }
      if (mounted.current) router.replace(routes.post(result.post.id));
    } catch {
      if (mounted.current)
        setLookupMessage(
          "We couldn’t check or clear saved post recovery. Please try again.",
        );
    } finally {
      publishInFlight.current = false;
      if (mounted.current) setChecking(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      <Stack.Screen
        options={{
          header: () => (
            <AppHeader
              leading="close"
              onLeadingPress={closeComposer}
              title="Create post"
              titleAlign="center"
              trailing={
                <Button
                  disabled={!canPublish}
                  size="sm"
                  onPress={() => void publish()}
                >
                  <Text>
                    {isSaving ? "Saving…" : isUpdating ? "Update" : "Publish"}
                  </Text>
                </Button>
              }
            />
          ),
        }}
      />
      <KeyboardAwareScrollView
        className="flex-1"
        bottomOffset={24}
        pointerEvents={uncertain || isSaving || checking ? "none" : "auto"}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={pageContainerClassName(
          "narrow",
          "gap-6 px-2 pb-8 pt-4 md:px-6 md:pb-12 md:pt-6",
        )}
      >
        <Card className="gap-4 border-border bg-card p-4 shadow-none">
          <View className="gap-2">
            <Text variant="h1" className="text-left">
              Rate anything
            </Text>
            {!entity ? (
              <Text className="text-sm">
                Choose a category, then search finds in that category.
              </Text>
            ) : null}
          </View>

          <View className="gap-3">
            {!entity && entityId && entityFromRoute.isError ? (
              <FeedbackState
                variant="error"
                title="Couldn’t load the selected find."
                actionLabel="Retry"
                onAction={() => void entityFromRoute.refetch()}
              />
            ) : null}
            {!entity &&
            entityId &&
            entityFromRoute.isSuccess &&
            !entityFromRoute.data ? (
              <Text variant="muted">
                This find is no longer available. Search for another find below.
              </Text>
            ) : null}
            {entity ? (
              <View className="min-h-11 flex-row items-center gap-3 border-l-2 border-primary px-3 py-1.5">
                <Icon as={MapPin} className="size-5 text-primary" />
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text className="truncate text-base font-semibold">
                    {entity.name}
                  </Text>
                  <Text variant="muted" className="truncate text-xs">
                    {[entity.category.label, entity.locality]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <Button
                  disabled={isSaving}
                  className="shrink-0"
                  size="xs"
                  variant="ghost"
                  onPress={clearEntity}
                >
                  <Text className="text-sm text-primary">Change</Text>
                </Button>
              </View>
            ) : (
              <>
                {categories.isError ? (
                  <FeedbackState
                    variant="error"
                    title="Couldn’t load find categories."
                    actionLabel="Retry"
                    onAction={() => void categories.refetch()}
                  />
                ) : null}
                <View
                  accessibilityRole="tablist"
                  className="flex-row flex-wrap gap-2"
                >
                  {(categories.data ?? []).map((category) => (
                    <Button
                      key={category.id}
                      accessibilityRole="tab"
                      accessibilityState={{
                        selected: categorySlug === category.slug,
                      }}
                      size="sm"
                      variant={
                        categorySlug === category.slug ? "default" : "outline"
                      }
                      onPress={() => {
                        setCategorySlug(category.slug);
                        setSearch("");
                      }}
                    >
                      <Text>{category.label}</Text>
                    </Button>
                  ))}
                </View>
                {categorySlug ? (
                  <SearchInput
                    accessibilityLabel="Search finds"
                    placeholder="Search by name or location in this category"
                    value={search}
                    onChangeText={setSearch}
                  />
                ) : null}
                {categorySlug && search.trim().length < 2 ? (
                  <Text variant="muted">
                    Enter at least two characters to search this category.
                  </Text>
                ) : null}
                {categorySlug &&
                search.trim().length >= 2 &&
                (isDebouncing || results.isLoading) ? (
                  <FindSearchSkeleton leadingPin rows={1} className="gap-3" />
                ) : null}
                {categorySlug && !isDebouncing && results.isError ? (
                  <FeedbackState
                    actionLabel="Retry"
                    onAction={() => void results.refetch()}
                    title="Couldn’t load these finds."
                    variant="error"
                  />
                ) : null}
                {categorySlug && !isDebouncing
                  ? results.data?.map((item) => (
                      <Button
                        key={item.id}
                        className="border border-border bg-card"
                        size="content"
                        variant="ghost"
                        onPress={() => selectEntity(item)}
                      >
                        <Icon as={MapPin} className="text-primary" />
                        <View className="min-w-0 flex-1 gap-0.5">
                          <Text className="truncate text-left font-medium">
                            {item.name}
                          </Text>
                          <Text
                            variant="muted"
                            className="truncate text-left text-xs"
                          >
                            {[item.category.label, item.locality]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        </View>
                      </Button>
                    ))
                  : null}
                {categorySlug &&
                search.trim().length >= 2 &&
                !isDebouncing &&
                !results.isLoading &&
                results.data?.length === 0 ? (
                  <View className="gap-2 border-t border-border pt-3">
                    <Text variant="muted" className="text-sm">
                      Can’t find it? Add it to Revit, then share your rating.
                    </Text>
                    <Button
                      className="self-start px-0 has-[>svg]:px-0"
                      size="sm"
                      variant="link"
                      onPress={() =>
                        router.push({
                          pathname: "/entities/search",
                          params: {
                            returnTo: "share",
                            query: search.trim(),
                            category: categorySlug,
                            add: "true",
                          },
                        })
                      }
                    >
                      <Text className="text-primary">Add this find</Text>
                      <Icon as={ArrowRight} className="size-4 text-primary" />
                    </Button>
                  </View>
                ) : null}
              </>
            )}
          </View>

          {entity ? (
            <>
              <View className="gap-3 border-t border-border pt-6">
                <View className="flex-row items-center justify-between">
                  <Text variant="small">Your rating</Text>
                </View>
                {existingRating.isError ? (
                  <FeedbackState
                    variant="error"
                    title="Couldn’t check your existing rating."
                    actionLabel="Retry"
                    onAction={() => void existingRating.refetch()}
                  />
                ) : null}
                {existingRating.isLoading ? (
                  <RatingStarsLoading
                    className="w-full flex-row flex-wrap items-center justify-between gap-3"
                    gap={5}
                    label="Checking your rating"
                    readOnly={false}
                    starSize={25}
                  />
                ) : (
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-row items-center gap-3">
                      <StarRating
                        value={score}
                        disabled={isSaving}
                        starSize={25}
                        gap={5}
                        onChange={(nextScore) => {
                          selectionFeedback();
                          dirtyFields.current.score = true;
                          setScore(nextScore);
                        }}
                      />
                      <Text className="text-sm font-medium" variant="muted">
                        {score === null ? "Not rated" : `${score} of 5`}
                      </Text>
                    </View>
                    {score !== null ? (
                      <Button
                        accessibilityLabel="Clear your rating"
                        className="shrink-0"
                        size="xs"
                        disabled={isSaving}
                        variant="link"
                        onPress={() => {
                          selectionFeedback();
                          dirtyFields.current.score = true;
                          setScore(null);
                        }}
                      >
                        <Text className="text-sm text-primary">
                          Clear rating
                        </Text>
                      </Button>
                    ) : null}
                  </View>
                )}
              </View>

              <View className="gap-3 border-t border-border pt-6">
                <View className="flex-row items-center justify-between">
                  <Text variant="small">Review (optional)</Text>
                  <Text variant="muted">{body.length}/2000</Text>
                </View>
                <Textarea
                  accessibilityLabel="Review"
                  editable={!isSaving && !uncertain && !checking}
                  maxLength={2000}
                  placeholder="What did you like, or what should people know?"
                  value={body}
                  onChangeText={(value) => {
                    dirtyFields.current.body = true;
                    setBody(value);
                  }}
                />
              </View>

              {!isUpdating ? (
                <View className="gap-3 border-t border-border pt-6">
                  <View className="flex-row items-center justify-between">
                    <Text variant="small">Photos (optional)</Text>
                    <Text variant="muted">{images.length}/3</Text>
                  </View>
                  <ImagePickerCarousel
                    images={images}
                    onImagesChange={setImages}
                    maxImages={MAX_IMAGES}
                    disabled={isSaving}
                    addLabel="Add photos"
                  />
                </View>
              ) : null}
            </>
          ) : null}

          {mutationError ? (
            <Text variant="small" className="text-destructive">
              {
                normalizeApiError(
                  mutationError,
                  API_ERROR_MESSAGES.PUBLISH_YOUR_RATING,
                ).message
              }
            </Text>
          ) : null}
        </Card>
      </KeyboardAwareScrollView>
      {uncertain ? (
        <View className="gap-2 p-4">
          <Text variant="small" className="text-destructive">
            Your post may have been published. Check the result or retry
            publishing before editing.
          </Text>
          <Button
            disabled={checking || isSaving}
            variant="outline"
            onPress={() => void checkOutcome()}
          >
            <Text>{checking ? "Checking…" : "Check result"}</Text>
          </Button>
          {lookupMessage ? <Text variant="small">{lookupMessage}</Text> : null}
        </View>
      ) : null}
    </SafeAreaView>
  );
}
