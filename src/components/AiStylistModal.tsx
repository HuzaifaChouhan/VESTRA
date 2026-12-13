import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SuggestedPieceTile } from "@/components/SuggestedPieceTile";
import { RADIUS } from "@/constants/radius";
import {
  AI_STYLE_TOO_FEW_ITEMS_MESSAGE,
  useOutfitStylist,
} from "@/hooks/useOutfitStylist";
import { SUGGESTION_OCCASIONS } from "@/lib/outfitSuggester";
import { useTheme } from "@/theme/ThemeProvider";

export function AiStylistModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    occasion,
    setOccasion,
    suggestion,
    canStyle,
    activeAiDetails,
    aiStyleNotice,
    feedbackBadgeLabel,
    isStylingWithAI,
    isSavingOutfit,
    isCurrentSuggestionSaved,
    isSuggestionLiked,
    isSuggestionDisliked,
    styleWithAI,
    rateSuggestion,
    saveSuggestion,
    resetSession,
  } = useOutfitStylist({ autoGenerate: false });

  useEffect(() => {
    if (!visible) {
      resetSession();
    }
  }, [resetSession, visible]);

  const hasResult = Boolean(suggestion && suggestion.ok);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <View
                style={[
                  styles.titleBadge,
                  { backgroundColor: colors.glassActive },
                ]}
              >
                <Ionicons name="sparkles" size={14} color={colors.primary} />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>
                Style with AI
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close AI stylist"
              style={({ pressed }) => [
                styles.closeButton,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <View style={styles.occasionRow}>
              {SUGGESTION_OCCASIONS.map((opt) => {
                const selected = occasion === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setOccasion(opt.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.occasionChip,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.surfaceAlt,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.occasionText,
                        { color: selected ? colors.onPrimary : colors.text },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {!canStyle ? (
              <View
                style={[
                  styles.messageCard,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.messageText, { color: colors.textMuted }]}>
                  {AI_STYLE_TOO_FEW_ITEMS_MESSAGE}
                </Text>
                <Pressable
                  onPress={() => {
                    onClose();
                    router.push("/add-item");
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: colors.primary },
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={16}
                    color={colors.onPrimary}
                  />
                  <Text
                    style={[
                      styles.primaryButtonText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Add item
                  </Text>
                </Pressable>
              </View>
            ) : !hasResult && isStylingWithAI ? (
              <View
                style={[
                  styles.loadingCard,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                ]}
              >
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.text }]}>
                  Styling your outfit...
                </Text>
              </View>
            ) : !hasResult ? (
              <Pressable
                onPress={() => void styleWithAI()}
                accessibilityRole="button"
                accessibilityLabel="Style with AI"
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.fullButton,
                  { backgroundColor: colors.primary },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="sparkles-outline"
                  size={16}
                  color={colors.onPrimary}
                />
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: colors.onPrimary },
                  ]}
                >
                  Style with AI
                </Text>
              </Pressable>
            ) : suggestion && suggestion.ok ? (
              <View
                style={[
                  styles.resultCard,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.resultHeader}>
                  <View style={styles.resultTitleGroup}>
                    <Text
                      style={[styles.resultTitle, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {suggestion.outfitName}
                    </Text>
                    <Text
                      style={[styles.resultSub, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {suggestion.summaryLine}
                    </Text>
                  </View>

                  {feedbackBadgeLabel ? (
                    <View
                      accessibilityLiveRegion="polite"
                      style={[
                        styles.notedPill,
                        { backgroundColor: colors.accentSoft },
                      ]}
                    >
                      <Ionicons
                        name="checkmark"
                        size={12}
                        color={colors.accentText}
                      />
                      <Text
                        style={[
                          styles.notedText,
                          { color: colors.accentText },
                        ]}
                      >
                        {feedbackBadgeLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {aiStyleNotice ? (
                  <View
                    style={[
                      styles.noticeBox,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.noticeText, { color: colors.text }]}>
                      {aiStyleNotice}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.itemsRow}>
                  {suggestion.items.map((piece) => (
                    <SuggestedPieceTile
                      key={piece.id}
                      piece={piece}
                      onBeforeNavigate={onClose}
                    />
                  ))}
                </View>

                {activeAiDetails ? (
                  <View style={styles.detailsBlock}>
                    {activeAiDetails.reason ? (
                      <Text style={[styles.reasonText, { color: colors.text }]}>
                        {activeAiDetails.reason}
                      </Text>
                    ) : null}
                    {activeAiDetails.tips.map((tip, idx) => (
                      <Text
                        key={idx}
                        style={[styles.tipText, { color: colors.textMuted }]}
                      >
                        • {tip}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => void styleWithAI({ avoidCurrentOnRetry: true })}
                    disabled={isStylingWithAI}
                    accessibilityRole="button"
                    accessibilityLabel="Try another AI outfit"
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                      pressed && !isStylingWithAI && styles.pressed,
                    ]}
                  >
                    {isStylingWithAI ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Ionicons
                        name="refresh-outline"
                        size={15}
                        color={colors.text}
                      />
                    )}
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        { color: colors.text },
                      ]}
                    >
                      {isStylingWithAI ? "Styling..." : "Try again"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => rateSuggestion(true)}
                    disabled={isSuggestionLiked}
                    hitSlop={{ top: 5, bottom: 5, left: 4, right: 4 }}
                    accessibilityRole="button"
                    accessibilityLabel="Like suggested outfit"
                    accessibilityState={{ selected: isSuggestionLiked }}
                    style={({ pressed }) => [
                      styles.thumbButton,
                      {
                        backgroundColor: isSuggestionLiked
                          ? colors.accentSoft
                          : pressed
                            ? colors.glassActive
                            : colors.surface,
                        borderColor: isSuggestionLiked
                          ? colors.accentSoft
                          : pressed
                            ? colors.primary
                            : colors.border,
                      },
                      pressed && !isSuggestionLiked && styles.thumbPressed,
                    ]}
                  >
                    <Ionicons
                      name={isSuggestionLiked ? "thumbs-up" : "thumbs-up-outline"}
                      size={15}
                      color={isSuggestionLiked ? colors.accentText : colors.text}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => rateSuggestion(false)}
                    disabled={isSuggestionDisliked}
                    hitSlop={{ top: 5, bottom: 5, left: 4, right: 4 }}
                    accessibilityRole="button"
                    accessibilityLabel="Dislike suggested outfit"
                    accessibilityState={{ selected: isSuggestionDisliked }}
                    style={({ pressed }) => [
                      styles.thumbButton,
                      {
                        backgroundColor: isSuggestionDisliked
                          ? colors.glassActive
                          : pressed
                            ? colors.glassActive
                            : colors.surface,
                        borderColor:
                          isSuggestionDisliked || pressed
                            ? colors.primary
                            : colors.border,
                      },
                      pressed && !isSuggestionDisliked && styles.thumbPressed,
                    ]}
                  >
                    <Ionicons
                      name={
                        isSuggestionDisliked
                          ? "thumbs-down"
                          : "thumbs-down-outline"
                      }
                      size={15}
                      color={
                        isSuggestionDisliked ? colors.primary : colors.text
                      }
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => void saveSuggestion()}
                    disabled={isSavingOutfit || isCurrentSuggestionSaved}
                    accessibilityRole="button"
                    accessibilityLabel="Save suggested outfit"
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: colors.primary },
                      pressed && styles.pressed,
                    ]}
                  >
                    {isSavingOutfit ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.onPrimary}
                      />
                    ) : (
                      <>
                        <Ionicons
                          name={
                            isCurrentSuggestionSaved
                              ? "checkmark-circle"
                              : "bookmark-outline"
                          }
                          size={15}
                          color={colors.onPrimary}
                        />
                        <Text
                          style={[
                            styles.primaryButtonText,
                            { color: colors.onPrimary },
                          ]}
                        >
                          {isCurrentSuggestionSaved ? "Saved" : "Save outfit"}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(17, 13, 24, 0.54)",
  },
  sheet: {
    borderTopWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 18,
    paddingTop: 16,
    maxHeight: "86%",
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titleBadge: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    gap: 14,
    paddingBottom: 6,
  },
  occasionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  occasionChip: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  occasionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  messageCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 16,
    gap: 12,
    alignItems: "flex-start",
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  loadingCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingVertical: 28,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "600",
  },
  resultCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 14,
    gap: 12,
  },
  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  resultTitleGroup: {
    flex: 1,
    gap: 2,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  resultSub: {
    fontSize: 12.5,
  },
  notedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  notedText: {
    fontSize: 11,
    fontWeight: "700",
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  itemsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  detailsBlock: {
    gap: 4,
  },
  reasonText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  tipText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  thumbButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  thumbPressed: {
    transform: [{ scale: 0.92 }],
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },
  fullButton: {
    paddingVertical: 12,
  },
  primaryButtonText: {
    fontSize: 13.5,
    fontWeight: "800",
  },
  pressed: { opacity: 0.78 },
});
