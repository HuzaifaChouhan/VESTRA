import { BlurTargetView } from "expo-blur";
import { Tabs } from "expo-router";
import { useRef, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";

import { GlassTabBar } from "@/components/GlassTabBar";
import { useTheme } from "@/theme/ThemeProvider";

export default function TabsLayout() {
  const { colors } = useTheme();
  const targetRef = useRef<ComponentRef<typeof View> | null>(null);

  return (
    <View style={styles.root}>
      <BlurTargetView ref={targetRef} style={styles.root}>
        <Tabs
          tabBar={() => null}
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
          }}
        >
        <Tabs.Screen
          name="index"
          options={{ title: "Home", headerShown: false }}
        />
        <Tabs.Screen
          name="outfits"
          options={{ title: "Outfits", headerShown: false }}
        />
        <Tabs.Screen name="wardrobe" options={{ title: "Wardrobe" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
        </Tabs>
      </BlurTargetView>
      <GlassTabBar targetRef={targetRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});