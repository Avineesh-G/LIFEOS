/**
 * LifeOS — Liquid Glass Theme & Ambient Appearance
 * Restores pure black OLED surfaces with per-interface colors and customizable Liquid Glass presets.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Palette, SunHorizon } from '@phosphor-icons/react';
import { PALETTES } from '../theme/palettes';
import { useM3Theme } from '../theme/ThemeContext';
import { triggerHaptic } from '../utils/haptics';
import { handleAppBack } from '../utils/backNavigation';
import { LargeTitleHeader } from '../ui/navigation/LargeTitleHeader';

type AmbientSetting = 'off' | 'low' | 'medium';

export default function ThemeSettings() {
  const navigate = useNavigate();
  const { activePalette, setPaletteId } = useM3Theme();
  const [ambient, setAmbient] = useState<AmbientSetting>(() => {
    try {
      const saved = localStorage.getItem('lifeos_ambient_light') as AmbientSetting;
      if (saved === 'off' || saved === 'low' || saved === 'medium') return saved;
    } catch {}
    return 'medium';
  });

  const handleAmbientChange = (val: AmbientSetting) => {
    triggerHaptic('selection');
    setAmbient(val);
    try {
      localStorage.setItem('lifeos_ambient_light', val);
      window.dispatchEvent(new Event('lifeos:ambient-light-changed'));
    } catch {}
  };

  return (
    <div className="min-h-screen bg-black text-white pb-6">
      <LargeTitleHeader
        title="Appearance"
        subtitle={`Pure Black OLED · ${activePalette.name}`}
        onBack={() => handleAppBack(navigate)}
      />

      <div className="max-w-xl mx-auto px-1 pt-1 space-y-5">
        <div className="glass-hero p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl bg-[#1B1B20] flex items-center justify-center shrink-0 shadow-md"
                style={{ color: activePalette.tertiarySeed }}
              >
                <Palette size={19} weight="fill" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{activePalette.name}</div>
                <div className="text-[11.5px] text-white/65 truncate">{activePalette.description}</div>
              </div>
            </div>
            <span
              className="text-[10.5px] font-bold px-2.5 py-1 rounded-full shrink-0 bg-[#1B1B20]"
              style={{ color: activePalette.tertiarySeed }}
            >
              Active
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full overflow-hidden bg-white/10">
            <div
              className="h-full w-full rounded-full"
              style={{ backgroundColor: activePalette.tertiarySeed }}
            />
          </div>
        </div>

        <div className="glass-card p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/75">
              Chromatic Ink Mode
            </span>
            <span className="text-[11px] font-semibold" style={{ color: 'var(--app-accent-text, #E4E4E7)' }}>
              Apple Liquid Glass
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PALETTES.map((pal) => {
              const selected = activePalette.id === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setPaletteId(pal.id);
                  }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    selected ? 'droplet-active' : 'glass-flat text-white/75 hover:text-white'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-lg shrink-0 flex items-center justify-center bg-[#1B1B20]"
                    style={{ color: pal.tertiarySeed }}
                  >
                    {selected ? <Check size={12} weight="bold" /> : <Palette size={12} weight="duotone" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: selected ? pal.tertiarySeed : '#FFFFFF' }}
                    >
                      {pal.name}
                    </div>
                    <div className="text-[10px] text-white/50 truncate">
                      {pal.isDefault ? 'Distinct ink per route' : pal.seed}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="glass-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SunHorizon size={16} weight="duotone" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
              <span className="text-xs font-bold uppercase tracking-wider text-white/75">
                Ambient Glow Intensity
              </span>
            </div>
            <span className="text-[11px] font-semibold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
              {ambient === 'medium' ? 'Light Ambient' : ambient === 'low' ? 'Ultra Subtle' : 'Off'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'off' as const, label: 'Off' },
              { id: 'low' as const, label: 'Subtle' },
              { id: 'medium' as const, label: 'Ambient' },
            ]).map((opt) => {
              const active = ambient === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleAmbientChange(opt.id)}
                  className={`py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    active ? 'droplet-active' : 'glass-flat text-white/60 hover:text-white'
                  }`}
                  style={active ? { color: 'var(--app-accent-text, #93C5FD)' } : undefined}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
