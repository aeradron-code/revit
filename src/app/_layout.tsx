import { NavigationBar } from "expo-navigation-bar";
import {
  DarkTheme,
  DefaultTheme,
  router,
  Stack,
  ThemeProvider,
  usePathname,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { Fragment, useEffect } from "react";
import { Platform, View } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Uniwind, useUniwind } from "uniwind";
import "../global.css";

import { PortalHost } from "@rn-primitives/portal";
import { AppHeader } from "@/components/navigation/app-header";
import { AuthenticatedShell } from "@/components/navigation/authenticated-shell";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { PublicLandingScreen } from "@/features/landing/public-landing-screen";
import { ProfileMessageScreen } from "@/features/profile/profile-state-screen";
import { routes } from "@/lib/routes";
import { AppProvider } from "@/providers/app-provider";
import {
  AuthProvider,
  needsProfileCompletion,
  useAuth,
} from "@/providers/auth-provider";
import { ThemePreferenceProvider } from "@/providers/theme-preference-provider";

SplashScreen.preventAutoHideAsync();
if (Platform.OS !== "web") {
  Uniwind.setTheme("system");
}

const SafeAreaContainer = Platform.OS === "web" ? Fragment : SafeAreaProvider;

export default function TabLayout() {
  const { theme } = useUniwind();
  const isDark = theme === "dark";
  const colors = isDark ? Colors.dark : Colors.light;
  const navigationTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      border: colors.border,
      card: colors.backgroundElement,
      notification: colors.primary,
      primary: colors.primary,
      text: colors.text,
    },
  };

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return (
    <>
      <SafeAreaContainer>
        <KeyboardProvider>
          <AppProvider>
            <ThemePreferenceProvider>
              <AuthProvider>
                <ThemeProvider value={navigationTheme}>
                  <View className="flex-1">
                    <RootNavigator />
                    <PortalHost />
                  </View>
                </ThemeProvider>
              </AuthProvider>
            </ThemePreferenceProvider>
          </AppProvider>
        </KeyboardProvider>
      </SafeAreaContainer>

      <StatusBar style={isDark ? "light" : "dark"} />
      <NavigationBar style={isDark ? "light" : "dark"} />
    </>
  );
}

function RootNavigator() {
  const pathname = usePathname();
  const {
    isLoading,
    isPasswordRecovery,
    passwordRecoveryError,
    profile,
    profileError,
    clearPasswordRecoveryError,
    retryProfile,
    retrySession,
    sessionError,
    session,
  } = useAuth();
  const needsOnboarding = needsProfileCompletion(profile);
  const canEnterApp = Boolean(session) && !needsOnboarding;
  const canRenderPublicRoute =
    Platform.OS === "web" &&
    !session &&
    ["/", "/support", "/privacy", "/terms"].includes(pathname);
  const canRenderPublicAuthRoute =
    Platform.OS === "web" &&
    !session &&
    ["/auth", "/auth/sign-up", "/auth/forgot-password", "/auth/reset"].includes(
      pathname,
    );

  useEffect(() => {
    if (!isLoading) {
      void SplashScreen.hideAsync();
      if (Platform.OS === "web") {
        const browserPathname =
          window.location.pathname.replace(/\/+$/, "") || "/";
        const routePathname = pathname.replace(/\/+$/, "") || "/";
        if (browserPathname !== routePathname) return;

        document.documentElement.classList.remove("route-bootstrap-pending");
        document
          .getElementById("revit-session-bootstrap")
          ?.setAttribute("hidden", "");
      }
    }
  }, [isLoading, pathname]);

  if (sessionError) {
    return <SessionUnavailableScreen onRetry={() => void retrySession()} />;
  }

  if (canRenderPublicRoute && pathname === "/") return <PublicLandingScreen />;

  if (isLoading && !canRenderPublicRoute && !canRenderPublicAuthRoute) {
    return <AuthLoadingScreen />;
  }

  if (session && profileError && !profile) {
    return (
      <ProfileMessageScreen
        edges={["top", "bottom", "left", "right"]}
        title="Profile unavailable"
        description="We couldn&apos;t load your account profile. Check your connection and try again."
        action={() => void retryProfile()}
      />
    );
  }

  return (
    <AuthenticatedShell enabled={canEnterApp && !isPasswordRecovery}>
      <View className="flex-1">
        {passwordRecoveryError ? (
          <View
            className="flex-row items-center justify-between gap-2 bg-elevated px-4 py-2"
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            <Text className="flex-1" variant="small">
              {passwordRecoveryError}
            </Text>
            <Button
              size="sm"
              variant="ghost"
              onPress={clearPasswordRecoveryError}
            >
              <Text>Dismiss</Text>
            </Button>
          </View>
        ) : null}
        {session && profile && profileError ? (
          <View
            className="flex-row items-center justify-between gap-2 bg-elevated px-4 py-2"
            accessibilityLiveRegion="polite"
          >
            <Text className="flex-1" variant="small">
              Couldn’t refresh your profile.
            </Text>
            <Button
              size="sm"
              variant="ghost"
              onPress={() => void retryProfile()}
            >
              <Text>Retry</Text>
            </Button>
          </View>
        ) : null}
        <Stack
          screenOptions={{
            header: ({ navigation, options, route }) => (
              <AppHeader
                title={options.title ?? route.name}
                onBack={() => {
                  if (navigation.canGoBack()) {
                    navigation.goBack();
                    return;
                  }
                  router.replace(routes.home);
                }}
              />
            ),
          }}
        >
          <Stack.Protected guard={canEnterApp && !isPasswordRecovery}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="activity"
              options={{ headerShown: true, title: "Activity" }}
            />
            <Stack.Screen
              name="create/ask"
              options={{ headerShown: true, title: "Create post" }}
            />
            <Stack.Screen
              name="create/share"
              options={{ headerShown: true, title: "Create post" }}
            />
            <Stack.Screen
              name="entities/[id]"
              options={{ headerShown: true, title: "Find" }}
            />
            <Stack.Screen
              name="entities/search"
              options={({ route }) => ({
                headerShown: true,
                title:
                  (route.params as { returnTo?: string } | undefined)
                    ?.returnTo === "share"
                    ? "Create"
                    : "Finds",
              })}
            />
            <Stack.Screen
              name="posts/[id]"
              options={{ headerShown: true, title: "Post" }}
            />
            <Stack.Screen
              name="restaurants/[id]"
              options={{ headerShown: true, title: "Find" }}
            />
            <Stack.Screen
              name="restaurants/search"
              options={({ route }) => ({
                headerShown: true,
                title:
                  (route.params as { returnTo?: string } | undefined)
                    ?.returnTo === "share"
                    ? "Create"
                    : "Finds",
              })}
            />
            <Stack.Screen
              name="forums/[id]"
              options={{ headerShown: true, title: "Forums" }}
            />
            <Stack.Screen
              name="forums/create"
              options={{ headerShown: true, title: "Forums" }}
            />
            <Stack.Screen
              name="forums/[id]/create"
              options={{ headerShown: true, title: "Forums" }}
            />
            <Stack.Screen
              name="forums/[id]/posts/[postId]"
              options={{ headerShown: true, title: "Forum post" }}
            />
            <Stack.Screen
              name="picks/create"
              options={{ headerShown: true, title: "Picks" }}
            />
            <Stack.Screen
              name="picks/[id]"
              options={{ headerShown: true, title: "Picks" }}
            />
            <Stack.Screen
              name="users/[username]/index"
              options={{ headerShown: true, title: "Profile" }}
            />
            <Stack.Screen
              name="users/[username]/followers"
              options={{ headerShown: true, title: "Followers" }}
            />
            <Stack.Screen
              name="users/[username]/following"
              options={{ headerShown: true, title: "Following" }}
            />
            <Stack.Protected guard={canEnterApp && profile?.role === "admin"}>
              <Stack.Screen
                name="admin/reports"
                options={{ headerShown: true, title: "Report review" }}
              />
            </Stack.Protected>
          </Stack.Protected>

          <Stack.Protected
            guard={!session || needsOnboarding || isPasswordRecovery}
          >
            <Stack.Screen name="auth" options={{ headerShown: false }} />
          </Stack.Protected>

          <Stack.Screen
            name="settings"
            options={{ headerShown: true, title: "Settings" }}
          />
          <Stack.Screen
            name="privacy"
            options={{ headerShown: true, title: "Privacy Policy" }}
          />
          <Stack.Screen
            name="terms"
            options={{ headerShown: true, title: "Terms and Conditions" }}
          />
          <Stack.Screen
            name="support"
            options={{ headerShown: true, title: "Support" }}
          />
        </Stack>
      </View>
    </AuthenticatedShell>
  );
}

function AuthLoadingScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background px-6">
      <Text variant="large">Loading your session…</Text>
      <Text variant="muted">
        One moment while we securely restore your account.
      </Text>
    </View>
  );
}

function SessionUnavailableScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-background px-6">
      <Text variant="large">Can’t check your session</Text>
      <Text className="max-w-md text-center" variant="muted">
        We couldn’t verify whether you’re signed in. Check your connection and
        try again.
      </Text>
      <Button onPress={onRetry}>
        <Text>Retry</Text>
      </Button>
    </View>
  );
}
