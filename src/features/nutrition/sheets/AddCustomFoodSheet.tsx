import React, { useState, useEffect } from 'react';
import type { MealSlot, MealItemLog } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { formatQuantityWithUnit, resolveFoodNutrition } from '../../../utils/foodCatalogResolver';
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
  'Butter',
  'Peanut Butter',
  'Brown Bread',
  'Chapati',
  'Steamed Rice',
  'Dal Tadka',
  '2 Boiled Eggs',
  'Paneer Butter Masala',
  'Chicken Curry',
  'Curd',
  'Whey Protein',
];

const SERVING_UNIT_OPTIONS = [
  'scoop',
  'pc',
  'slice',
  'bowl',
  'cup',
  'glass',
  'plate',
  '100g',
  'serving',
];

const QUANTITY_PRESETS = [0.5, 1, 1.5, 2, 3, 4];

// ── Section 1: AI Food & Unit-Scaled Portion Sheet ──────────────────────────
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
  const [customUnit, setCustomUnit] = useState('serving');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFats, setCustomFats] = useState('');
  const [customPortion, setCustomPortion] = useState(1);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiEstimate, setAiEstimate] = useState<NutritionEstimate | null>(null);
  const [multiItemEstimate, setMultiItemEstimate] = useState<MultiItemEstimate | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCustomName('');
      setCustomUnit('serving');
      setCustomCalories('');
      setCustomProtein('');
      setCustomCarbs('');
      setCustomFats('');
      setCustomPortion(1);
      setAiEstimate(null);
      setMultiItemEstimate(null);
      setIsAiAnalyzing(false);
    }
  }, [isOpen]);

  // Synchronous local DB + catalog unit lookup + optional debounced AI analysis
  useEffect(() => {
    const trimmed = customName.trim();
    if (!trimmed) {
      setAiEstimate(null);
      setMultiItemEstimate(null);
      setCustomUnit('serving');
      setCustomCalories('');
      setCustomProtein('');
      setCustomCarbs('');
      setCustomFats('');
      setIsAiAnalyzing(false);
      return;
    }

    const { portion: extractedPortion } = extractPortionFromText(trimmed);
    const effectivePortion = extractedPortion !== null ? extractedPortion : customPortion;
    if (extractedPortion !== null && extractedPortion !== customPortion) {
      setCustomPortion(extractedPortion);
    }

    const instantMatch = matchLocalFoodDatabase(trimmed, effectivePortion);
    const catalogFallback = resolveFoodNutrition(trimmed);
    if (instantMatch) {
      setCustomCalories(instantMatch.caloriesPerServing.toString());
      setCustomUnit(instantMatch.unit.split(' ')[0] || catalogFallback.servingUnit);
      if (instantMatch.macros) {
        setCustomProtein(instantMatch.macros.protein.toString());
        setCustomCarbs(instantMatch.macros.carbs.toString());
        setCustomFats(instantMatch.macros.fats.toString());
      }
      setAiEstimate(instantMatch);
    } else if (!hasNutritionAiCredentials()) {
      setCustomUnit(catalogFallback.servingUnit);
    }

    const hasMultiDelimiter = /,|\+|&|\band\b/i.test(trimmed);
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
        setCustomUnit(estimate.unit.split(' ')[0] || catalogFallback.servingUnit);
        setCustomCalories(estimate.caloriesPerServing.toString());
        const estProtein =
          estimate.macros?.protein ??
          resolveItemProteinLocal(estimate.name, estimate.caloriesPerServing, aiProteinMap);
        setCustomProtein(estProtein.toString());
        if (estimate.macros?.carbs !== undefined) {
          setCustomCarbs(estimate.macros.carbs.toString());
        }
        if (estimate.macros?.fats !== undefined) {
          setCustomFats(estimate.macros.fats.toString());
        }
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
        const catalog = resolveFoodNutrition(it.name, it.caloriesPerServing);
        const itemProtein =
          it.macros?.protein ??
          resolveItemProteinLocal(it.name, it.caloriesPerServing, aiProteinMap);
        return {
          id: `item_${Date.now()}_${idx}`,
          name: it.name,
          calories: it.caloriesPerServing,
          protein: Math.round(itemProtein * 10) / 10,
          carbs: it.macros?.carbs ?? catalog.estCarbs,
          fats: it.macros?.fats ?? catalog.estFats,
          unit: (it.unit || catalog.servingUnit).split(' ')[0],
          servingWeightG: catalog.servingWeightG,
          portion: it.detectedPortion || 1,
          isExtra: true,
        };
      });
    } else {
      const finalName = (customName.trim() || aiEstimate?.name || 'Food item').trim();
      const caloriesNum = parseInt(customCalories, 10) || (aiEstimate?.caloriesPerServing ?? 100);
      const parsedProtein = parseFloat(customProtein);
      const parsedCarbs = parseFloat(customCarbs);
      const parsedFats = parseFloat(customFats);
      const catalog = resolveFoodNutrition(finalName, caloriesNum);

      const proteinNum = !Number.isNaN(parsedProtein)
        ? Math.max(0, parsedProtein)
        : aiEstimate?.macros?.protein ??
          resolveItemProteinLocal(finalName, caloriesNum, aiProteinMap);
      const carbsNum = !Number.isNaN(parsedCarbs)
        ? Math.max(0, parsedCarbs)
        : aiEstimate?.macros?.carbs ?? catalog.estCarbs;
      const fatsNum = !Number.isNaN(parsedFats)
        ? Math.max(0, parsedFats)
        : aiEstimate?.macros?.fats ?? catalog.estFats;
      const portionNum = Math.max(0.5, Math.round((customPortion || 1) * 10) / 10);

      newItems = [
        {
          id: `item_${Date.now()}`,
          name: finalName,
          calories: caloriesNum,
          protein: Math.round(proteinNum * 10) / 10,
          carbs: Math.round(carbsNum * 10) / 10,
          fats: Math.round(fatsNum * 10) / 10,
          unit: customUnit || catalog.servingUnit,
          servingWeightG: catalog.servingWeightG,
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
      title={`Log to ${slot === 'nightCanteen' ? 'Night Canteen' : slot.charAt(0).toUpperCase() + slot.slice(1)}`}
    >
      <div className="flex flex-col gap-3.5 py-2 pb-6">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-[rgba(235,235,245,0.45)]">
            Quick Select / Popular Items:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_FOOD_CHIPS.map((chip) => {
              const selected = customName.toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setCustomName(chip);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-transform active:scale-95 cursor-pointer touch-manipulation ${
                    selected
                      ? 'text-white font-semibold shadow-sm'
                      : 'glass-flat text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                  style={
                    selected
                      ? { background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }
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
                backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                color: 'var(--app-accent-text, #93C5FD)',
              }}
            >
              <LunaComicBubbleIcon size={12} color="currentColor" variant="filled" />
              Instant Unit Match
            </span>
          </div>
          <TextField
            placeholder="e.g., 2 scoops butter, 3 chapatis, paneer bowl..."
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            autoFocus
          />
        </div>

        {isAiAnalyzing && (
          <div
            className="flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold animate-pulse"
            style={{
              backgroundColor: 'var(--app-accent-soft, #1B1B20)',
              color: 'var(--app-accent-text, #93C5FD)',
            }}
          >
            <LunaComicBubbleIcon size={14} color="currentColor" className="animate-spin" />
            <span>Calculating per-unit calories &amp; macros...</span>
          </div>
        )}

        {multiItemEstimate && multiItemEstimate.items.length > 1 && !isAiAnalyzing && (
          <div
            className="flex flex-col gap-1.5 p-3 rounded-2xl glass-flat"
            style={{ backgroundColor: 'var(--app-accent-whisper, rgba(10, 132, 255, 0.08))' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                <LunaComicBubbleIcon size={13} color="currentColor" />
                Detected {multiItemEstimate.items.length} Items:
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
                    <span className="font-bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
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
              <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                <LunaComicBubbleIcon size={13} color="currentColor" />
                {aiEstimate.name}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/10 text-white/70 font-medium">
                {aiEstimate.source === 'database' ? 'Verified Unit Benchmark' : 'Smart AI Estimate'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5 flex-wrap gap-2">
              <span className="text-sm font-extrabold text-white tabular-nums">
                ~{aiEstimate.caloriesPerServing} kcal{' '}
                <span className="text-xs text-white/50 font-normal">/ {aiEstimate.unit}</span>
              </span>
              {aiEstimate.macros && (
                <div className="flex items-center gap-2 text-[11px] text-white/80 font-mono">
                  <span><span style={{ color: 'var(--app-accent-text, #93C5FD)' }}>P:</span> {aiEstimate.macros.protein}g</span>
                  <span><span style={{ color: 'var(--app-accent-text, #93C5FD)' }}>C:</span> {aiEstimate.macros.carbs}g</span>
                  <span><span style={{ color: 'var(--app-accent-text, #93C5FD)' }}>F:</span> {aiEstimate.macros.fats}g</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Serving Unit & Fractional Quantity Picker */}
        {!multiItemEstimate && (
          <>
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[rgba(235,235,245,0.75)]">
                Serving Unit
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SERVING_UNIT_OPTIONS.map((unitOpt) => (
                  <button
                    key={unitOpt}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setCustomUnit(unitOpt);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-transform active:scale-95 cursor-pointer touch-manipulation ${
                      customUnit === unitOpt
                        ? 'shadow-sm'
                        : 'bg-white/[0.06] text-white/65 hover:text-white'
                    }`}
                    style={
                      customUnit === unitOpt
                        ? {
                            backgroundColor: 'var(--app-accent-soft, rgba(74, 222, 128, 0.18))',
                            color: 'var(--app-accent-text, #4ADE80)',
                          }
                        : undefined
                    }
                  >
                    {unitOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-semibold text-[rgba(235,235,245,0.75)]">
                  Quantity Taken ({formatQuantityWithUnit(customPortion, customUnit)})
                </label>
                <span className="text-[10.5px] text-[rgba(235,235,245,0.45)]">
                  0.5x fine steps supported
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 glass-flat p-2 rounded-2xl flex-wrap">
                <div className="flex items-center gap-1 flex-wrap">
                  {QUANTITY_PRESETS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setCustomPortion(q);
                      }}
                      className={`px-2.5 h-8 rounded-full text-xs font-bold tabular-nums transition-transform active:scale-90 cursor-pointer touch-manipulation ${
                        Math.abs(customPortion - q) < 0.01 ? 'text-white shadow-md' : 'bg-white/10 text-white/80 hover:bg-white/15'
                      }`}
                      style={
                        Math.abs(customPortion - q) < 0.01
                          ? { background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }
                          : undefined
                      }
                    >
                      {q}×
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white/10 rounded-full px-1 py-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setCustomPortion((p) => Math.max(0.5, Math.round((p - 0.5) * 10) / 10));
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform cursor-pointer touch-manipulation"
                  >
                    <Minus size={12} weight="bold" />
                  </button>
                  <span className="w-9 text-center font-bold text-white tabular-nums text-xs">
                    {customPortion}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setCustomPortion((p) => Math.round((p + 0.5) * 10) / 10);
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform cursor-pointer touch-manipulation"
                  >
                    <Plus size={12} weight="bold" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[12px] font-semibold text-[rgba(235,235,245,0.85)]">
                  Nutrition per 1 {customUnit}
                </label>
                <div
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full shrink-0 select-none border-none"
                  style={{
                    backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                    color: 'var(--app-accent-text, #93C5FD)',
                  }}
                >
                  <Sparkle size={10} weight="fill" />
                  <span>Auto-Scaled</span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <TextField
                  type="number"
                  placeholder="Kcal"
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
                <TextField
                  type="number"
                  step="0.5"
                  placeholder="Carbs (g)"
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(e.target.value)}
                />
                <TextField
                  type="number"
                  step="0.5"
                  placeholder="Fats (g)"
                  value={customFats}
                  onChange={(e) => setCustomFats(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        <div
          className="p-3.5 rounded-2xl flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--app-accent-whisper, rgba(10, 132, 255, 0.08))' }}
        >
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-white/90">Total Scaled Entry:</span>
            <span className="text-[11px] text-white/50">
              {multiItemEstimate
                ? `${multiItemEstimate.items.length} detected items combined`
                : `${formatQuantityWithUnit(customPortion, customUnit)} × ${parseInt(customCalories, 10) || 0} kcal`}
            </span>
          </div>
          <div className="flex flex-col items-end shrink-0">
            <span className="text-base font-extrabold tabular-nums text-white leading-tight">
              {multiItemEstimate ? multiItemEstimate.totalCalories : singleTotalCalories} kcal
            </span>
            <span className="text-xs font-bold tabular-nums leading-tight" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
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
