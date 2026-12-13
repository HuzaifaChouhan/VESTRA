import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";

import type { WardrobeItem } from "@/constants/wardrobe";
import { useLocalWeather } from "@/hooks/useLocalWeather";
import { StyleDailyLimitError, styleOutfitWithAI } from "@/lib/aiService";
import {
  buildSuggestionFromItems,
  suggestOutfit,
  suggestOutfitAfterDislike,
  type OutfitFeedbackEntry,
  type OutfitSuggestion,
  type SuggestionOccasion,
} from "@/lib/outfitSuggester";
import { useOutfits } from "@/outfits/OutfitsProvider";
import { useWardrobe } from "@/wardrobe/WardrobeProvider";

export const AI_STYLE_FALLBACK_NOTICE =
  "AI styling is not available right now, here is a quick pick instead";
export const AI_STYLE_LIMIT_NOTICE =
  "You have used your AI styles for today.";
export const AI_STYLE_NO_ALTERNATIVE_NOTICE =
  "No other outfit available yet. Add more items to get more options.";
export const AI_STYLE_TOO_FEW_ITEMS_MESSAGE =
  "Add at least one top and one bottom to get suggestions";

function getSuggestionKey(suggestion: OutfitSuggestion | null): string | null {
  if (!suggestion || !suggestion.ok) return null;
  const sortedIds = [...suggestion.items].map((item) => item.id).sort().join(",");
  return `${suggestion.occasion}:${sortedIds}`;
}

export function useOutfitStylist(options?: { autoGenerate?: boolean }) {
  const autoGenerate = options?.autoGenerate ?? true;

  const { weather } = useLocalWeather();
  const { items, outfitFeedback, submitOutfitFeedback } = useWardrobe();
  const { addOutfit } = useOutfits();

  const outfitFeedbackRef = useRef(outfitFeedback);
  outfitFeedbackRef.current = outfitFeedback;

  const [occasion, setOccasion] = useState<SuggestionOccasion>("casual");
  const [suggestion, setSuggestion] = useState<OutfitSuggestion | null>(() =>
    autoGenerate
      ? suggestOutfit(items, weather, "casual", { feedback: outfitFeedback })
      : null
  );
  const [isSavingOutfit, setIsSavingOutfit] = useState(false);
  const [savedSuggestionKey, setSavedSuggestionKey] = useState<string | null>(
    null
  );
  const [suggestionFeedback, setSuggestionFeedback] = useState<{
    key: string;
    liked: boolean;
  } | null>(null);
  const [isStylingWithAI, setIsStylingWithAI] = useState(false);
  const [aiStyleResult, setAiStyleResult] = useState<{
    key: string;
    reason: string;
    tips: string[];
  } | null>(null);
  const [aiStyleNotice, setAiStyleNotice] = useState<string | null>(null);
  const [gotItVisible, setGotItVisible] = useState(false);

  const aiStyleSeqRef = useRef(0);
  const aiStyleAbortRef = useRef<AbortController | null>(null);
  const gotItTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearGotIt = useCallback(() => {
    if (gotItTimerRef.current !== null) {
      clearTimeout(gotItTimerRef.current);
      gotItTimerRef.current = null;
    }
    setGotItVisible(false);
  }, []);

  const flashGotIt = useCallback(() => {
    if (gotItTimerRef.current !== null) {
      clearTimeout(gotItTimerRef.current);
    }
    setGotItVisible(true);
    gotItTimerRef.current = setTimeout(() => {
      gotItTimerRef.current = null;
      setGotItVisible(false);
    }, 2200);
  }, []);

  const itemById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const itemIdsKey = useMemo(
    () => items.map((item) => item.id).join(","),
    [items]
  );
  const weatherKey = weather
    ? `${weather.tempC}:${weather.isRainy}:${weather.conditionLabel}`
    : "none";

  const canStyle = useMemo(
    () => suggestOutfit(items, weather, occasion).ok,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itemIdsKey, weatherKey, occasion]
  );

  const cancelPendingAIStyle = useCallback(() => {
    aiStyleSeqRef.current += 1;
    aiStyleAbortRef.current?.abort();
    aiStyleAbortRef.current = null;
    setIsStylingWithAI(false);
  }, []);

  useEffect(() => {
    return () => {
      aiStyleAbortRef.current?.abort();
      if (gotItTimerRef.current !== null) {
        clearTimeout(gotItTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    cancelPendingAIStyle();
    clearGotIt();
    if (autoGenerate) {
      setSuggestion(
        suggestOutfit(items, weather, occasion, {
          feedback: outfitFeedbackRef.current,
        })
      );
    } else {
      setSuggestion(null);
    }
    setSavedSuggestionKey(null);
    setSuggestionFeedback(null);
    setAiStyleResult(null);
    setAiStyleNotice(null);
    // Regenerate automatically only when wardrobe item set, weather, occasion, or mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerate, itemIdsKey, weatherKey, occasion, cancelPendingAIStyle, clearGotIt]);

  const currentSuggestionKey = getSuggestionKey(suggestion);
  const isCurrentSuggestionSaved = Boolean(
    currentSuggestionKey && savedSuggestionKey === currentSuggestionKey
  );
  const currentFeedback =
    currentSuggestionKey && suggestionFeedback?.key === currentSuggestionKey
      ? suggestionFeedback.liked
      : null;
  const isSuggestionLiked = currentFeedback === true;
  const isSuggestionDisliked = currentFeedback === false;
  const activeAiDetails =
    currentSuggestionKey && aiStyleResult?.key === currentSuggestionKey
      ? aiStyleResult
      : null;

  const shuffleSuggestion = useCallback(() => {
    cancelPendingAIStyle();
    clearGotIt();
    const avoidItemIds =
      suggestion && suggestion.ok
        ? suggestion.items.map((item) => item.id)
        : undefined;
    setSuggestion(
      suggestOutfit(items, weather, occasion, {
        avoidItemIds,
        feedback: outfitFeedbackRef.current,
      })
    );
    setSavedSuggestionKey(null);
    setSuggestionFeedback(null);
    setAiStyleResult(null);
    setAiStyleNotice(null);
  }, [cancelPendingAIStyle, clearGotIt, items, occasion, suggestion, weather]);

  const styleWithAI = useCallback(
    async (callOptions?: { avoidCurrentOnRetry?: boolean }) => {
      if (isStylingWithAI || items.length === 0) return;

      cancelPendingAIStyle();
      clearGotIt();
      const requestId = aiStyleSeqRef.current;
      const controller = new AbortController();
      aiStyleAbortRef.current = controller;

      setIsStylingWithAI(true);
      setAiStyleNotice(null);

      // On "Try again", ephemerally hint the current outfit as one to skip without saving a dislike.
      let feedbackHints: OutfitFeedbackEntry[] = outfitFeedbackRef.current;
      if (callOptions?.avoidCurrentOnRetry && suggestion?.ok) {
        feedbackHints = [
          {
            id: `retry-skip-${Date.now()}`,
            itemIds: suggestion.items.map((item) => item.id),
            occasion: suggestion.occasion,
            liked: false,
          },
          ...feedbackHints,
        ];
      }

      try {
        const result = await styleOutfitWithAI({
          occasion,
          weather,
          items,
          feedback: feedbackHints,
          signal: controller.signal,
        });
        if (requestId !== aiStyleSeqRef.current || controller.signal.aborted) {
          return;
        }

        const resolvedItems = result.itemIds
          .map((id) => itemById.get(id))
          .filter((entry): entry is WardrobeItem => entry !== undefined);

        if (resolvedItems.length !== result.itemIds.length) {
          throw new Error("Returned outfit referenced missing items.");
        }

        const nextSuggestion = buildSuggestionFromItems(
          resolvedItems,
          weather,
          occasion
        );
        if (!nextSuggestion.ok) {
          throw new Error(nextSuggestion.reason);
        }

        const nextKey = getSuggestionKey(nextSuggestion);
        if (!nextKey) {
          throw new Error("Invalid AI outfit.");
        }

        setSuggestion(nextSuggestion);
        setAiStyleResult({
          key: nextKey,
          reason: result.reason,
          tips: result.tips,
        });
        setSavedSuggestionKey(null);
        setSuggestionFeedback(null);
      } catch (err) {
        if (requestId !== aiStyleSeqRef.current || controller.signal.aborted) {
          return;
        }

        if (err instanceof StyleDailyLimitError) {
          setAiStyleNotice(AI_STYLE_LIMIT_NOTICE);
        } else {
          setAiStyleNotice(AI_STYLE_FALLBACK_NOTICE);
        }

        // If no outfit is currently displayed (e.g. Outfits modal initial tap), provide a quick rule pick.
        if (!suggestion || !suggestion.ok) {
          setSuggestion(
            suggestOutfit(items, weather, occasion, {
              feedback: outfitFeedbackRef.current,
            })
          );
          setSavedSuggestionKey(null);
          setSuggestionFeedback(null);
          setAiStyleResult(null);
        }
      } finally {
        if (requestId === aiStyleSeqRef.current) {
          aiStyleAbortRef.current = null;
          setIsStylingWithAI(false);
        }
      }
    },
    [
      cancelPendingAIStyle,
      clearGotIt,
      isStylingWithAI,
      itemById,
      items,
      occasion,
      suggestion,
      weather,
    ]
  );

  const rateSuggestion = useCallback(
    (liked: boolean) => {
      if (!suggestion || !suggestion.ok || !currentSuggestionKey) return;
      if (currentFeedback === liked) return;

      const itemIds = suggestion.items.map((item) => item.id);
      void submitOutfitFeedback({
        itemIds,
        occasion: suggestion.occasion,
        liked,
      });

      if (liked) {
        clearGotIt();
        setSuggestionFeedback({ key: currentSuggestionKey, liked: true });
        return;
      }

      cancelPendingAIStyle();
      const nextFeedback: OutfitFeedbackEntry[] = [
        {
          id: `pending-${Date.now()}`,
          itemIds,
          occasion: suggestion.occasion,
          liked: false,
        },
        ...outfitFeedbackRef.current,
      ];

      const next = suggestOutfitAfterDislike(
        items,
        weather,
        occasion,
        itemIds,
        nextFeedback
      );

      if (!next) {
        clearGotIt();
        setSuggestionFeedback({ key: currentSuggestionKey, liked: false });
        setAiStyleNotice(AI_STYLE_NO_ALTERNATIVE_NOTICE);
        return;
      }

      setSuggestion(next);
      setSavedSuggestionKey(null);
      setSuggestionFeedback(null);
      setAiStyleResult(null);
      setAiStyleNotice(null);
      flashGotIt();
    },
    [
      cancelPendingAIStyle,
      clearGotIt,
      currentFeedback,
      currentSuggestionKey,
      flashGotIt,
      items,
      occasion,
      submitOutfitFeedback,
      suggestion,
      weather,
    ]
  );

  const saveSuggestion = useCallback(async () => {
    if (
      !suggestion ||
      !suggestion.ok ||
      isSavingOutfit ||
      isCurrentSuggestionSaved
    ) {
      return;
    }
    setIsSavingOutfit(true);
    try {
      await addOutfit({
        name: suggestion.outfitName,
        occasion: suggestion.occasionLabel,
        itemIds: suggestion.items.map((item) => item.id),
        isFavorite: false,
      });
      setSavedSuggestionKey(currentSuggestionKey);
    } catch (err) {
      Alert.alert(
        "Could not save outfit",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setIsSavingOutfit(false);
    }
  }, [addOutfit, currentSuggestionKey, isCurrentSuggestionSaved, isSavingOutfit, suggestion]);

  const resetSession = useCallback(() => {
    cancelPendingAIStyle();
    clearGotIt();
    if (!autoGenerate) {
      setSuggestion(null);
    }
    setSavedSuggestionKey(null);
    setSuggestionFeedback(null);
    setAiStyleResult(null);
    setAiStyleNotice(null);
  }, [autoGenerate, cancelPendingAIStyle, clearGotIt]);

  const feedbackBadgeLabel: "Noted" | "Got it" | null = isSuggestionLiked
    ? "Noted"
    : gotItVisible
      ? "Got it"
      : null;

  return {
    occasion,
    setOccasion,
    suggestion,
    canStyle,
    weather,
    activeAiDetails,
    aiStyleNotice,
    feedbackBadgeLabel,
    isStylingWithAI,
    isSavingOutfit,
    isCurrentSuggestionSaved,
    isSuggestionLiked,
    isSuggestionDisliked,
    shuffleSuggestion,
    styleWithAI,
    rateSuggestion,
    saveSuggestion,
    resetSession,
  };
}
