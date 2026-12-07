import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";

import { Text } from "@/components/ui/text";
import { StarRating } from "@/features/ratings/star-rating";
import { cn } from "@/lib/utils";

const ignoreLoadingRatingChange = () => {};

type RatingStarsLoadingProps = {
  className?: string;
  gap?: number;
  label?: string;
  readOnly?: boolean;
  starSize?: number;
};

export function RatingStarsLoading({
  className,
  gap = 8,
  label,
  readOnly = true,
  starSize = 20,
}: RatingStarsLoadingProps) {
  const dotOpacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const dotAnimation = label
      ? Animated.loop(
          Animated.sequence([
            Animated.timing(dotOpacity, {
              toValue: 1,
              duration: 620,
              useNativeDriver: true,
            }),
            Animated.timing(dotOpacity, {
              toValue: 0.45,
              duration: 620,
              useNativeDriver: true,
            }),
          ]),
        )
      : null;

    dotAnimation?.start();

    return () => {
      dotAnimation?.stop();
    };
  }, [dotOpacity, label]);

  return (
    <View className={cn("flex-row items-center", className)}>
      <StarRating
        value={null}
        onChange={readOnly ? undefined : ignoreLoadingRatingChange}
        disabled
        loading
        animated={false}
        readOnly={readOnly}
        starSize={starSize}
        gap={gap}
      />
      {label ? (
        <View className="flex-row items-center gap-1.5">
          <Animated.View
            className="size-1.5 rounded-full bg-rating"
            style={{ opacity: dotOpacity }}
          />
          <Text className="text-xs" variant="muted">
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
