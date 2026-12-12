import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";
import { Skeleton } from "./Skeleton";

/** Skeleton placeholder matching `ItemCard` size and layout. */
export function ItemCardSkeleton({ width }: { width?: number | `${number}%` }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          width,
        },
      ]}
    >
      <Skeleton height={140} width="100%" borderRadius={RADIUS.sharp} />
      <View style={styles.info}>
        <Skeleton width="76%" height={15} borderRadius={RADIUS.sharp} />
        <Skeleton width="48%" height={12} borderRadius={RADIUS.sharp} />
      </View>
    </View>
  );
}

/**
 * Skeleton placeholder matching `OutfitCard`: one large block and three small
 * ones in the collage preview, plus title and piece-count lines.
 */
export function OutfitCardSkeleton({
  width,
  featured = false,
}: {
  width?: number | `${number}%`;
  featured?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          width,
        },
      ]}
    >
      <View
        style={featured ? styles.outfitCollageFeatured : styles.outfitCollage}
      >
        <View style={styles.outfitLargeTile}>
          <Skeleton width="100%" height="100%" borderRadius={RADIUS.sharp} />
        </View>
        <View style={styles.outfitSmallColumn}>
          <View style={styles.outfitSmallTop}>
            <Skeleton width="100%" height="100%" borderRadius={RADIUS.sharp} />
          </View>
          <View style={styles.outfitSmallBottomRow}>
            <View style={styles.outfitSmallQuarter}>
              <Skeleton width="100%" height="100%" borderRadius={RADIUS.sharp} />
            </View>
            <View style={styles.outfitSmallQuarter}>
              <Skeleton width="100%" height="100%" borderRadius={RADIUS.sharp} />
            </View>
          </View>
        </View>
      </View>
      <View style={styles.info}>
        <Skeleton width="72%" height={15} borderRadius={RADIUS.sharp} />
        <Skeleton width="54%" height={12} borderRadius={RADIUS.sharp} />
        {featured ? (
          <Skeleton width="42%" height={11} borderRadius={RADIUS.sharp} />
        ) : null}
      </View>
    </View>
  );
}

/** Skeleton placeholder matching Home & Outfits section headers. */
export function SectionHeaderSkeleton({
  horizontalPadding = 16,
}: {
  horizontalPadding?: number;
}) {
  return (
    <View
      style={[
        styles.sectionHeader,
        { paddingHorizontal: horizontalPadding },
      ]}
    >
      <Skeleton width={132} height={18} borderRadius={RADIUS.sharp} />
      <Skeleton width={46} height={14} borderRadius={RADIUS.sharp} />
    </View>
  );
}

/** Skeleton placeholder matching the Outfits "Create outfit with AI" banner card. */
export function AiOutfitBannerSkeleton() {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.aiBannerCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.aiBannerTextCol}>
        <Skeleton width={76} height={12} borderRadius={RADIUS.sharp} />
        <Skeleton width="78%" height={20} borderRadius={RADIUS.sharp} />
        <Skeleton width="90%" height={12} borderRadius={RADIUS.sharp} />
        <Skeleton
          width={126}
          height={34}
          borderRadius={RADIUS.pill}
          style={styles.heroFitButton}
        />
      </View>
      <Skeleton width={84} height={84} borderRadius={RADIUS.sharp} />
    </View>
  );
}

/** Skeleton placeholder matching the Home "Today's AI fit" hero card. */
export function HeroFitSkeleton() {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.heroFitCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.heroFitTopRow}>
        <Skeleton width={104} height={22} borderRadius={RADIUS.pill} />
        <Skeleton width={76} height={22} borderRadius={RADIUS.pill} />
      </View>
      <View style={styles.heroFitBody}>
        <View style={styles.heroFitTextCol}>
          <Skeleton width="86%" height={22} borderRadius={RADIUS.sharp} />
          <Skeleton width="62%" height={13} borderRadius={RADIUS.sharp} />
          <Skeleton
            width={116}
            height={36}
            borderRadius={RADIUS.pill}
            style={styles.heroFitButton}
          />
        </View>
        <View style={styles.heroFitCollage}>
          <Skeleton width={68} height={96} borderRadius={RADIUS.sharp} />
          <Skeleton
            width={68}
            height={96}
            borderRadius={RADIUS.sharp}
            style={styles.heroFitCollageOffset}
          />
        </View>
      </View>
    </View>
  );
}

/** Skeleton matching the edge-to-edge hero + overlapping sheet of `item/[id]`. */
export function ItemDetailSkeleton() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();

  const heroHeight = Math.round(screenHeight * 0.62);
  const sheetOverlap = 28;

  return (
    <View style={[styles.detailRoot, { backgroundColor: colors.background }]}>
      <Skeleton
        width="100%"
        height={heroHeight}
        borderRadius={RADIUS.sharp}
        style={styles.detailHero}
      />

      <View
        style={[
          styles.detailSheet,
          {
            marginTop: heroHeight - sheetOverlap,
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom, 16) + 84,
          },
        ]}
      >
        <View
          style={[styles.handlePill, { backgroundColor: colors.border }]}
        />
        <View style={styles.detailTitleRow}>
          <View style={styles.detailTitleCol}>
            <Skeleton width="72%" height={24} borderRadius={RADIUS.sharp} />
            <Skeleton width="44%" height={14} borderRadius={RADIUS.sharp} />
          </View>
          <Skeleton width={76} height={32} borderRadius={RADIUS.pill} />
        </View>

        <View style={styles.chipRow}>
          <Skeleton width={74} height={28} borderRadius={RADIUS.pill} />
          <Skeleton width={88} height={28} borderRadius={RADIUS.pill} />
          <Skeleton width={68} height={28} borderRadius={RADIUS.pill} />
        </View>

        <View
          style={[
            styles.statCard,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Skeleton width={96} height={14} borderRadius={RADIUS.sharp} />
          <Skeleton width="60%" height={18} borderRadius={RADIUS.sharp} />
        </View>

        <View style={styles.notesGroup}>
          <Skeleton width={64} height={13} borderRadius={RADIUS.sharp} />
          <Skeleton width="100%" height={14} borderRadius={RADIUS.sharp} />
          <Skeleton width="82%" height={14} borderRadius={RADIUS.sharp} />
        </View>
      </View>

      <View
        style={[
          styles.detailBottomBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 14),
          },
        ]}
      >
        <Skeleton width="48%" height={48} borderRadius={RADIUS.pill} />
        <Skeleton width="48%" height={48} borderRadius={RADIUS.pill} />
      </View>
    </View>
  );
}

/** Skeleton matching the collage hero + piece rows of `outfit/[id]`. */
export function OutfitDetailSkeleton() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.outfitDetailRoot,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 60,
          paddingBottom: Math.max(insets.bottom, 24),
        },
      ]}
    >
      <Skeleton width="100%" height={220} borderRadius={RADIUS.sharp} />

      <View style={styles.outfitDetailHeader}>
        <Skeleton width="64%" height={26} borderRadius={RADIUS.sharp} />
        <Skeleton width={90} height={26} borderRadius={RADIUS.pill} />
      </View>

      <View style={styles.notesGroup}>
        <Skeleton width="92%" height={14} borderRadius={RADIUS.sharp} />
        <Skeleton width="68%" height={14} borderRadius={RADIUS.sharp} />
      </View>

      <View style={styles.piecesSection}>
        <Skeleton width={110} height={16} borderRadius={RADIUS.sharp} />
        {[0, 1, 2].map((index) => (
          <View
            key={index}
            style={[
              styles.pieceRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Skeleton width={52} height={52} borderRadius={RADIUS.sharp} />
            <View style={styles.pieceMeta}>
              <Skeleton width="62%" height={15} borderRadius={RADIUS.sharp} />
              <Skeleton width="38%" height={12} borderRadius={RADIUS.sharp} />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.outfitDetailActions}>
        <Skeleton width="48%" height={48} borderRadius={RADIUS.pill} />
        <Skeleton width="48%" height={48} borderRadius={RADIUS.pill} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: "hidden",
  },
  info: {
    padding: 12,
    gap: 6,
  },
  outfitCollage: {
    flexDirection: "row",
    height: 110,
    gap: 2,
  },
  outfitCollageFeatured: {
    flexDirection: "row",
    height: 162,
    gap: 2,
  },
  outfitLargeTile: {
    flex: 1.25,
  },
  outfitSmallColumn: {
    flex: 1,
    gap: 2,
  },
  outfitSmallTop: {
    flex: 1,
  },
  outfitSmallBottomRow: {
    flex: 1,
    flexDirection: "row",
    gap: 2,
  },
  outfitSmallQuarter: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  detailRoot: {
    flex: 1,
  },
  detailHero: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  detailSheet: {
    flex: 1,
    borderTopLeftRadius: RADIUS.sharp,
    borderTopRightRadius: RADIUS.sharp,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 20,
  },
  handlePill: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: RADIUS.pill,
  },
  detailTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  detailTitleCol: {
    flex: 1,
    gap: 8,
  },
  chipRow: {
    flexDirection: "row",
    gap: 8,
  },
  statCard: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  notesGroup: {
    gap: 8,
  },
  detailBottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  outfitDetailRoot: {
    flex: 1,
    paddingHorizontal: 16,
    gap: 18,
  },
  outfitDetailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  piecesSection: {
    gap: 10,
  },
  pieceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  pieceMeta: {
    flex: 1,
    gap: 6,
  },
  outfitDetailActions: {
    marginTop: "auto",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heroFitCard: {
    marginHorizontal: 16,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  heroFitTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroFitBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroFitTextCol: {
    flex: 1,
    gap: 8,
  },
  heroFitButton: {
    marginTop: 6,
  },
  heroFitCollage: {
    flexDirection: "row",
    alignItems: "center",
    width: 126,
    justifyContent: "flex-end",
  },
  heroFitCollageOffset: {
    marginLeft: -18,
    marginTop: 12,
  },
  aiBannerCard: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  aiBannerTextCol: {
    flex: 1,
    gap: 7,
  },
});
