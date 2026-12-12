import { useAuth } from "@/auth/AuthProvider";
import { RADIUS } from "@/constants/radius";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useProfile } from "@/profile/ProfileProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { AVATAR_SIZE, useAvatarTransition } from "@/transitions/AvatarTransition";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const MODES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={{ color: colors.textMuted }}>{label}</Text>
    </View>
  );
}

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  isLast?: boolean;
  onPress?: () => void;
};

function SettingsRow({ icon, label, isLast, onPress }: SettingsRowProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress ?? (() => Alert.alert(label, "Coming soon"))}
      style={[
        styles.row,
        !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const { signOut } = useAuth();
  const { profile } = useProfile();
  const { items } = useWardrobe();
  const { outfits } = useOutfits();
  const { setSource } = useAvatarTransition();
  const tabBarSpace = useTabBarSpace();

  const [isSigningOut, setIsSigningOut] = useState(false);

  const favoritesCount = outfits.filter((outfit) => Boolean(outfit.isFavorite)).length;

  const avatarRef = useRef<ComponentRef<typeof View>>(null);

  const initial = (profile.name.trim()[0] ?? "?").toUpperCase();

  async function performSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const result = await signOut();
      if (result.error) {
        Alert.alert("Could not log out", result.error);
      }
    } finally {
      setIsSigningOut(false);
    }
  }

  function confirmLogOut() {
    if (Platform.OS === "web") {
      if (window.confirm("Log out of Vestra?")) {
        void performSignOut();
      }
      return;
    }

    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => void performSignOut() },
    ]);
  }

  function openEditProfile() {
    const avatar = avatarRef.current;
    if (!avatar) {
      router.push("/edit-profile");
      return;
    }
    avatar.measureInWindow((x, y) => {
      setSource({ x, y });
      router.push("/edit-profile");
    });
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
    >
      <View style={styles.header}>
        <View
          ref={avatarRef}
          collapsable={false}
          style={[styles.avatar, { backgroundColor: colors.primary }]}
        >
          {profile.avatarUri ? (
            <Image
              source={{ uri: profile.avatarUri }}
              style={styles.avatarImage}
            />
          ) : (
            <Text style={[styles.avatarText, { color: colors.onPrimary }]}>
              {initial}
            </Text>
          )}
        </View>
        <Text style={[styles.name, { color: colors.text }]}>{profile.name}</Text>
        <Text style={{ color: colors.textMuted }}>{profile.email}</Text>
      </View>

      <View
        style={[
          styles.card,
          styles.statsRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Stat value={String(items.length)} label="Items" />
        <Stat value={String(outfits.length)} label="Outfits" />
        <Stat value={String(favoritesCount)} label="Favorites" />
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Appearance
        </Text>
        <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
          {MODES.map((m) => {
            const selected = mode === m.value;
            return (
              <Pressable
                key={m.value}
                onPress={() => setMode(m.value)}
                style={[
                  styles.segment,
                  selected && { backgroundColor: colors.primary },
                ]}
              >
                <Text style={{ color: selected ? colors.onPrimary : colors.text }}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <SettingsRow
          icon="person-outline"
          label="Edit profile"
          onPress={openEditProfile}
        />
        <SettingsRow
          icon="notifications-outline"
          label="Notifications"
          onPress={() => router.push("/notifications")}
        />
        <SettingsRow
          icon="lock-closed-outline"
          label="Privacy"
          onPress={() => router.push("/privacy")}
        />
        <SettingsRow
          icon="help-circle-outline"
          label="Help and support"
          onPress={() => router.push("/help")}
          isLast
        />
      </View>

      <Pressable
        onPress={confirmLogOut}
        disabled={isSigningOut}
        style={styles.logout}
      >
        <Text style={[styles.logoutText, { color: colors.danger }]}>
          {isSigningOut ? "Logging out..." : "Log out"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 20 },
  header: { alignItems: "center", gap: 6, paddingVertical: 12 },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 6,
  },
  avatarImage: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarText: { fontSize: 32, fontWeight: "600" },
  name: { fontSize: 20, fontWeight: "600" },
  card: { borderWidth: 1, borderRadius: RADIUS.sharp },
  statsRow: { flexDirection: "row", paddingVertical: 16 },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 22, fontWeight: "600" },
  section: { gap: 8 },
  sectionLabel: { fontSize: 13 },
  segmented: { flexDirection: "row", borderRadius: RADIUS.pill, padding: 4 },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowLabel: { flex: 1, fontSize: 15 },
  logout: { alignItems: "center", paddingVertical: 12 },
  logoutText: { fontSize: 15, fontWeight: "500" },
});