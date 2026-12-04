import { useState } from "react";
import { Link, type Href } from "expo-router";
import { Platform, Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";

const PREVIEW_LINES = 4;
const ESTIMATED_CHARACTER_WIDTH = 7.5;

export function PostBodyPreview({
  body,
  isDetail,
  href,
}: {
  body: string | null;
  isDetail: boolean;
  href: Href;
}) {
  const [showReadMore, setShowReadMore] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(0);

  if (!body) return null;

  const estimatedLineCount =
    previewWidth > 0
      ? body.split("\n").reduce((total, line) => {
          const availableWidth = Math.max(previewWidth - 16, 1);
          return (
            total +
            Math.max(
              1,
              Math.ceil(
                (line.length * ESTIMATED_CHARACTER_WIDTH) / availableWidth,
              ),
            )
          );
        }, 0)
      : 0;
  const shouldShowReadMore =
    showReadMore ||
    (Platform.OS === "web" && estimatedLineCount > PREVIEW_LINES);

  return (
    <View
      className="gap-1 px-2"
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width;
        setPreviewWidth((current) => (current === width ? current : width));
      }}
    >
      {isDetail ? (
        <Text className="text-sm leading-5">{body}</Text>
      ) : (
        <Link href={href} asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Open full post"
            className="active:opacity-90"
          >
            <Text
              className="text-sm leading-5"
              numberOfLines={isExpanded ? undefined : PREVIEW_LINES}
              onTextLayout={
                isExpanded
                  ? undefined
                  : (event) => {
                      const shouldShow =
                        event.nativeEvent.lines.length >= PREVIEW_LINES;
                      setShowReadMore((current) =>
                        current === shouldShow ? current : shouldShow,
                      );
                    }
              }
            >
              {body}
            </Text>
          </Pressable>
        </Link>
      )}
      {!isDetail && shouldShowReadMore ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          className="self-start"
          onPress={() => setIsExpanded((current) => !current)}
        >
          <Text className="text-sm font-semibold text-primary">
            {isExpanded ? "Show less" : "Read more"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
