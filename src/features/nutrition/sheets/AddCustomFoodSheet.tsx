import React, { useState, useEffect } from 'react';
import type { MealSlot, MealItemLog } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { LunaComicBubbleIcon } from '../../../ui/tokens/LunaComicBubbleIcon';
import {
  Sheet,
  TextField,
  Button,
  Plus,
  Minus,
  Sparkle,
} from '../../../ui';
import {
  analyzeFoodWithAi,
  hasNutritionAiCredentials,
  matchLocalFoodDatabase,
  extractPortionFromText,
  parseMultiFoodItems,
  resolveItemProteinLocal,
  type NutritionEstimate,
  type MultiItemEstimate,
} from '../../../utils/aiNutrition';

const QUICK_FOOD_CHIPS = [
  'Chapati',
  'Steamed Rice',
  'Dal Tadka',
  'Paneer Butter Masala',
  '2 Boiled Eggs',
  'Maggi',
  'Chicken Curry',
  'Curd',
  'Banana',
  'Whey Protein',
];

// ── Section 1: AI Food & Portion Auto-Analyzer Sheet ────────────────────────
export interface AddCustomFoodSheetProps {
  isOpen: boolean;
  onClose: () => void;
  slot: MealSlot;
  aiProteinMap: Record<string, number>;
  onLogItems: (slot: MealSlot, items: MealItemLog[]) => Promise<void>;
}

export default React.memo(function AddCustomFoodSheet({
  isOpen,
  onClose,
  slot,
  aiProteinMap,
  onLogItems,
}: AddCustomFoodSheetProps) {
  const [customName, setCustomName] = useState('');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customPortion, setCustomPortion] = useState(1);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiEstimate, setAiEstimate] = useState<NutritionEstimate | null>(null);
  const [multiItemEstimate, setMultiItemEstimate] = useState<MultiItemEstimate | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCustomName('');
      setCustomCalories('');
      setCustomProtein('');
      setCustomPortion(1);
      setAiEstimate(null);
      setMultiItemEstimate(null);
      setIsAiAnalyzing(false);
    }
  }, [isOpen]);

  // Synchronous local DB lookup + debounced AI analysis
  useEffect(() => {
    const trimmed = customName.trim();
    if (!trimmed) {
      setAiEstimate(null);
      setMultiItemEstimate(null);
      setCustomCalories('');
      setCustomProtein('');
      setIsAiAnalyzing(false);
      return;
    }

    const { portion: extractedPortion } = extractPortionFromText(trimmed);
    const effectivePortion = extractedPortion !== null ? extractedPortion : customPortion;
    if (extractedPortion !== null && extractedPortion !== customPortion) {
      setCustomPortion(extractedPortion);
    }

    const instantMatch = matchLocalFoodDatabase(trimmed, effectivePortion);
    if (instantMatch) {
      setCustomCalories(instantMatch.caloriesPerServing.toString());
      if (instantMatch.macros) {
        setCustomProtein(instantMatch.macros.protein.toString());
      }
      setAiEstimate(instantMatch);
    }

    const hasMultiDelimiter = /,|\+|\&|\band\b/i.test(trimmed);
    if (instantMatch && !hasMultiDelimiter && !hasNutritionAiCredentials()) {
      setMultiItemEstimate(null);
      setIsAiAnalyzing(false);
      return;
    }

    let isCancelled = false;
    setIsAiAnalyzing(true);

    const timer = setTimeout(async () => {
      try {
        const multi = await parseMultiFoodItems(trimmed, true);
        if (isCancelled) return;
        if (multi && multi.items.length > 1) {
          setMultiItemEstimate(multi);
          setAiEstimate(null);
          setCustomCalories(multi.totalCalories.toString());
          setCustomProtein(multi.totalProtein.toString());
          setIsAiAnalyzing(false);
          return;
        }
        setMultiItemEstimate(null);

        const estimate = await analyzeFoodWithAi(trimmed, effectivePortion, true);
        if (isCancelled) return;
        setAiEstimate(estimate);
        setCustomCalories(estimate.caloriesPerServing.toString());
        const estProtein =
          estimate.macros?.protein ??
          resolveItemProteinLocal(estimate.name, estimate.caloriesPerServing, aiProteinMap);
        setCustomProtein(estProtein.toString());
      } catch (err) {
        console.warn('AI Food analysis error:', err);
      } finally {
        if (!isCancelled) setIsAiAnalyzing(false);
      }
    }, 320);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [customName, customPortion, aiProteinMap]);

  const handleSubmit = async () => {
    if (!customName.trim()) return;
    triggerHaptic('success');

    let newItems: MealItemLog[];
    if (multiItemEstimate && multiItemEstimate.items.length > 1) {
      newItems = multiItemEstimate.items.map((it, idx) => {
        const itemProtein =
          it.macros?.protein ??
          resolveItemProteinLocal(it.name, it.caloriesPerServing, aiProteinMap);
        return {
          id: `item_${Date.now()}_${idx}`,
          name: it.name,
          calories: it.caloriesPerServing,
          protein: Math.round(itemProtein * 10) / 10,
          carbs: it.macros?.carbs,
          fats: it.macros?.fats,
          portion: it.detectedPortion || 1,
          isExtra: true,
        };
      });
    } else {
      const finalName = (customName.trim() || aiEstimate?.name || 'Food item').trim();
      const caloriesNum = parseInt(customCalories, 10) || (aiEstimate?.caloriesPerServing ?? 100);
      const parsedProtein = parseFloat(customProtein);
      const proteinNum = !Number.isNaN(parsedProtein)
        ? Math.max(0, parsedProtein)
        : aiEstimate?.macros?.protein ??
          resolveItemProteinLocal(finalName, caloriesNum, aiProteinMap);
      const portionNum = Math.max(0.5, customPortion || 1);

      newItems = [
        {
          id: `item_${Date.now()}`,
          name: finalName,
          calories: caloriesNum,
          protein: Math.round(proteinNum * 10) / 10,
          carbs: aiEstimate?.macros?.carbs,
          fats: aiEstimate?.macros?.fats,
          portion: portionNum,
          isExtra: true,
        },
      ];
    }

    await onLogItems(slot, newItems);
    onClose();
  };

  const singleTotalCalories = Math.round(customPortion * (parseInt(customCalories, 10) || 0));
  const singleTotalProtein =
    Math.round(customPortion * (parseFloat(customProtein) || 0) * 10) / 10;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      heightClass="max-h-[88vh] h-auto"
      title={`Log to ${slot.charAt(0).toUpperCase() + slot.slice(1)}`}
    >
      <div className="flex flex-col gap-3.5 py-2 pb-6">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.45)]">
            Quick Select / Popular Items:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_FOOD_CHIPS.map((chip) => {
              const selected = customName.toLowerCase().includes(chip.toLowerCase());
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setCustomName(chip);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'text-white font-semibold shadow-sm'
                      : 'glass-flat text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                  style={
                    selected
                      ? { background: 'var(--preset-gradient, linear-gradient(135deg, #B54B6B 0%, #C96180 100%))' }
                      : undefined
                  }
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-semibold text-[rgba(235,235,245,0.75)]">
              Food / Item Name
            </label>
            <span
              className="flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                color: 'var(--app-accent-text, #E28BA4)',
              }}
            >
              <LunaComicBubbleIcon size={12} color="currentColor" variant="filled" />
              AI Analyzed
            </span>
          </div>
          <TextField
            placeholder="e.g., 3 Chapatis, Paneer bowl, 2 Boiled eggs, Dal..."
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            autoFocus
          />
        </div>

        {isAiAnalyzing && (
          <div
            className="flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold animate-pulse"
            style={{
              backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
              color: 'var(--app-accent-text, #E28BA4)',
            }}
          >
            <LunaComicBubbleIcon size={14} color="currentColor" className="animate-spin" />
            <span>AI is analyzing food ingredients and calculating calories...</span>
          </div>
        )}

        {multiItemEstimate && multiItemEstimate.items.length > 1 && !isAiAnalyzing && (
          <div
            className="flex flex-col gap-1.5 p-3 rounded-2xl glass-flat"
            style={{ backgroundColor: 'var(--app-accent-whisper, rgba(10, 132, 255, 0.08))' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                <LunaComicBubbleIcon size={13} color="currentColor" />
                AI Detected {multiItemEstimate.items.length} Items:
              </span>
              <span className="text-xs font-extrabold text-white tabular-nums">
                {multiItemEstimate.totalCalories} kcal · {multiItemEstimate.totalProtein}g P
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {multiItemEstimate.items.map((it, idx) => {
                const itProtein =
                  it.macros?.protein ??
                  resolveItemProteinLocal(it.name, it.caloriesPerServing, aiProteinMap);
                return (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] text-white/90 font-medium"
                  >
                    {it.detectedPortion}× {it.name}{' '}
                    <span className="font-bold" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                      ({it.totalCalories} kcal · {Math.round(itProtein * it.detectedPortion * 10) / 10}g P)
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {aiEstimate && !multiItemEstimate && !isAiAnalyzing && (
          <div className="flex flex-col gap-1.5 p-3 rounded-2xl bg-white/[0.04]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
                <LunaComicBubbleIcon size={13} color="currentColor" />
                {aiEstimate.name}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/10 text-white/70 font-medium">
                {aiEstimate.source === 'database' ? 'Verified Database' : 'Smart AI Estimate'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-sm font-extrabold text-white tabular-nums">
                ~{aiEstimate.caloriesPerServing} kcal ·{' '}
                {aiEstimate.macros?.protein ??
                  resolveItemProteinLocal(aiEstimate.name, aiEstimate.caloriesPerServing, aiProteinMap)}
                g P <span className="text-xs text-white/50 font-normal">/ {aiEstimate.unit}</span>
              </span>
              {aiEstimate.macros && (
                <div className="flex items-center gap-2 text-[11px] text-white/80 font-mono">
                  <span>
                    <span style={{ color: 'var(--app-accent-text, #E28BA4)' }}>P:</span> {aiEstimate.macros.protein}g
                  </span>
                  <span>
                    <span style={{ color: 'var(--app-accent-text, #E28BA4)' }}>C:</span> {aiEstimate.macros.carbs}g
                  </span>
                  <span>
                    <span style={{ color: 'var(--app-accent-text, #E28BA4)' }}>F:</span> {aiEstimate.macros.fats}g
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-semibold text-[rgba(235,235,245,0.75)]">
              Quantity / Portions Eaten
            </label>
            <span className="text-[10.5px] text-[rgba(235,235,245,0.45)]">
              AI computes kcal & protein
            </span>
          </div>
          <div className="flex items-center justify-between glass-flat p-2 rounded-2xl">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setCustomPortion(q);
                  }}
                  className={`w-8 h-8 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    customPortion === q ? 'text-white shadow-md' : 'bg-white/10 text-white/80 hover:bg-white/15'
                  }`}
                  style={
                    customPortion === q
                      ? { background: 'var(--preset-gradient, linear-gradient(135deg, #B54B6B 0%, #C96180 100%))' }
                      : undefined
                  }
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-white/10 rounded-full px-1 py-0.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setCustomPortion((p) => Math.max(0.5, p - 1));
                }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform cursor-pointer"
              >
                <Minus size={12} weight="bold" />
              </button>
              <span className="w-6 text-center font-bold text-white tabular-nums text-sm">
                {customPortion}
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setCustomPortion((p) => p + 1);
                }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform cursor-pointer"
              >
                <Plus size={12} weight="bold" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[12px] font-semibold text-[rgba(235,235,245,0.85)]">
              Nutrition per serving (kcal & protein)
            </label>
            <div
              className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full shrink-0 select-none border-none"
              style={{
                backgroundColor: 'var(--app-accent-soft, rgba(181, 75, 107, 0.16))',
                color: 'var(--app-accent-text, #E28BA4)',
              }}
            >
              <Sparkle size={10} weight="fill" />
              <span>Auto-Applied by AI</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <TextField
              type="number"
              placeholder="Calories (kcal)"
              value={customCalories}
              onChange={(e) => setCustomCalories(e.target.value)}
            />
            <TextField
              type="number"
              step="0.5"
              placeholder="Protein (g)"
              value={customProtein}
              onChange={(e) => setCustomProtein(e.target.value)}
            />
          </div>
        </div>

        <div
          className="p-3.5 rounded-2xl flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--app-accent-whisper, rgba(10, 132, 255, 0.08))' }}
        >
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-white/90">Total Auto-Applied:</span>
            <span className="text-[11px] text-white/50">
              {multiItemEstimate
                ? `${multiItemEstimate.items.length} detected items combined`
                : `${customPortion} ${aiEstimate?.unit || 'portion(s)'} × ${parseInt(customCalories, 10) || 0} kcal · ${parseFloat(customProtein) || 0}g P`}
            </span>
          </div>
          <div className="flex flex-col items-end shrink-0">
            <span className="text-base font-extrabold tabular-nums text-white leading-tight">
              {multiItemEstimate ? multiItemEstimate.totalCalories : singleTotalCalories} kcal
            </span>
            <span className="text-xs font-bold tabular-nums leading-tight" style={{ color: 'var(--app-accent-text, #E28BA4)' }}>
              {multiItemEstimate ? multiItemEstimate.totalProtein : singleTotalProtein}g protein
            </span>
          </div>
        </div>

        <div className="pt-1">
          <Button
            variant="prominent"
            className="w-full"
            disabled={!customName.trim() || (!customCalories && !multiItemEstimate)}
            onClick={handleSubmit}
          >
            Log {multiItemEstimate ? `${multiItemEstimate.items.length} Items` : 'Food'} (
            {multiItemEstimate
              ? `${multiItemEstimate.totalCalories} kcal · ${multiItemEstimate.totalProtein}g P`
              : `${singleTotalCalories} kcal · ${singleTotalProtein}g P`}
            )
          </Button>
        </div>
      </div>
    </Sheet>
  );
});

