import { router } from "expo-router";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { FadeInUp } from "@/components/FadeInUp";
import { ItemCard } from "@/components/ItemCard";
import { OutfitCard } from "@/components/OutfitCard";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useProfile } from "@/profile/ProfileProvider";
import { useTabBarSpace } from "@/theme/layout";
import { useTheme } from "@/theme/ThemeProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      <Pressable onPress={onSeeAll} hitSlop={8}>
        <Text style={[styles.seeAll, { color: colors.primary }]}>See all</Text>
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const { profile } = useProfile();
  const tabBarSpace = useTabBarSpace();
  const { items } = useWardrobe();
  const { outfits } = useOutfits();

  // Newest first. Real "date added" will come with the database.
  const recentItems = [...items].reverse().slice(0, 6);
  const recentOutfits = [...outfits].reverse().slice(0, 4);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
      showsVerticalScrollIndicator={false}
    >
      <FadeInUp>
        <Text style={[styles.greeting, { color: colors.textMuted }]}>Welcome back</Text>
        <Text style={[styles.name, { color: colors.text }]}>{profile.name}</Text>
      </FadeInUp>

      <FadeInUp delay={100}>
        <SectionHeader
          title="Recently added"
          onSeeAll={() => router.navigate("/wardrobe")}
        />
        <FlatList
          horizontal
          data={recentItems}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hList}
          renderItem={({ item }) => <ItemCard item={item} width={150} />}
        />
      </FadeInUp>

      <FadeInUp delay={200}>
        <SectionHeader
          title="Recent outfits"
          onSeeAll={() => router.navigate("/outfits")}
        />
        {recentOutfits.length > 0 ? (
          <FlatList
            horizontal
            data={recentOutfits}
            keyExtractor={(outfit) => outfit.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hList}
            renderItem={({ item }) => <OutfitCard outfit={item} width={230} />}
          />
        ) : (
          <Pressable
            onPress={() => router.push("/create-outfit")}
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No outfits yet
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Tap to create your first outfit from your wardrobe
            </Text>
          </Pressable>
        )}
      </FadeInUp>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, gap: 24 },
  greeting: { fontSize: 14, paddingHorizontal: 16 },
  name: { fontSize: 26, fontWeight: "800", paddingHorizontal: 16 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700" },
  seeAll: { fontSize: 13, fontWeight: "600" },
  hList: { paddingHorizontal: 16, gap: 12 },
  emptyCard: {
    marginHorizontal: 16,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  emptySub: { fontSize: 13 },
});