import { OutfitsProvider } from "@/outfits/OutfitsProvider";
import { ProfileProvider } from "@/profile/ProfileProvider";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { AvatarTransitionProvider } from "@/transitions/AvatarTransition";
import { WardrobeProvider } from "@/wardrobe/WardrobeProvider";
import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from "expo-router/react-navigation";

function RootStack() {
  const { colors, isDark } = useTheme();

  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen
          name="add-item"
          options={{ headerShown: true, title: "Add item" }}
        />
        <Stack.Screen
          name="item/[id]"
          options={{ headerShown: true, title: "Item" }}
        />
        <Stack.Screen
          name="create-outfit"
          options={{ headerShown: true, title: "Create outfit" }}
        />
        <Stack.Screen
          name="outfit/[id]"
          options={{ headerShown: true, title: "Outfit" }}
        />
        <Stack.Screen
          name="edit-profile"
          options={{
            headerShown: true,
            title: "Edit profile",
            animation: "fade",
          }}
        />
      </Stack>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <ProfileProvider>
        <WardrobeProvider>
          <OutfitsProvider>
            <AvatarTransitionProvider>
              <RootStack />
            </AvatarTransitionProvider>
          </OutfitsProvider>
        </WardrobeProvider>
      </ProfileProvider>
    </ThemeProvider>
  );
}