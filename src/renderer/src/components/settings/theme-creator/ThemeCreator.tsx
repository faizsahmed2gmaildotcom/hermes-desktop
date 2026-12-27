import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { AppModal, AppModalTitle } from "../../modal/AppModal";
import { Toggle } from "../../common/Toggle";
import type { SelectMenuOption } from "../../common/SelectMenu";
import { useTheme } from "../../ThemeProvider";
import { useI18n } from "../../useI18n";
import { rgbaToHsva, type HSVA } from "../../../theme/color";
import {
  THEME_CREATOR_HIDDEN_TOKENS,
  ALPHA_TOKENS,
  SEED_DEFAULTS,
  SEED_TOKENS,
  THEME_TOKENS,
  createInitialTokenState,
  normalizeHsvaForToken,
  resolvePalette,
  resolveToken,
  tokenLabel,
  type SeedToken,
  type ThemeToken,
  type TokenState,
} from "../../../theme/tokens";
import ColorPicker from "./ColorPicker";

export interface ThemeCreatorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SLOT_COUNT = SEED_TOKENS.length;

function initialStates(): Map<ThemeToken, TokenState> {
  const states = new Map<ThemeToken, TokenState>();
  for (const token of SEED_TOKENS) {
    states.set(token, {
      auto: false,
      manual: rgbaToHsva(SEED_DEFAULTS[token]),
    });
  }
  return states;
}

function sameHsva(a: HSVA, b: HSVA): boolean {
  return a.h === b.h && a.s === b.s && a.v === b.v && a.a === b.a;
}

/** Three-column color editor. Draft-only: no save, name, or persistence yet. */
export default function ThemeCreator({
  open,
  onOpenChange,
}: ThemeCreatorProps): React.JSX.Element {
  const { t } = useI18n();
  const { applyCustomPalette } = useTheme();
  const [simpleMode, setSimpleMode] = useState(true);
  const [targets, setTargets] = useState<ThemeToken[]>([...SEED_TOKENS]);
  const [states, setStates] =
    useState<Map<ThemeToken, TokenState>>(initialStates);
  const statesRef = useRef(states);

  const palette = useMemo(() => resolvePalette(states), [states]);

  // Edits update the draft and provider in the same event; no drag-time effect.
  const commitStates = (next: Map<ThemeToken, TokenState>): void => {
    statesRef.current = next;
    setStates(next);
    if (open) applyCustomPalette(resolvePalette(next));
  };

  // Reapply the stored draft only when the creator opens.
  useEffect(() => {
    if (open) applyCustomPalette(resolvePalette(statesRef.current));
  }, [open, applyCustomPalette]);

  const simpleLabels: Record<SeedToken, string> = {
    "bg-primary": t("settings.theme.creator.appearance"),
    "bg-secondary": t("settings.theme.creator.background"),
    accent: t("settings.theme.creator.accent"),
  };

  const excluded = new Set<ThemeToken>(targets);
  const options: SelectMenuOption[] = THEME_TOKENS.filter(
    (token) => !excluded.has(token) && !THEME_CREATOR_HIDDEN_TOKENS.has(token),
  )
    .map((token) => ({ value: token, label: tokenLabel(token) }))
    .sort((a, b) =>
      b.label.localeCompare(a.label, undefined, { sensitivity: "base" }),
    );

  const selectTarget = (index: number, token: ThemeToken): void => {
    const previous = statesRef.current;
    if (!previous.has(token)) {
      const next = new Map(previous);
      next.set(token, createInitialTokenState(token, previous));
      commitStates(next);
    }
    setTargets((previousTargets) => {
      const next = [...previousTargets];
      next[index] = token;
      return next;
    });
  };

  const updateColor = (token: ThemeToken, next: HSVA): void => {
    const previous = statesRef.current;
    const normalized = normalizeHsvaForToken(token, next);
    const current = previous.get(token);
    if (current && !current.auto && sameHsva(current.manual, normalized)) {
      return;
    }
    const map = new Map(previous);
    map.set(token, { auto: false, manual: normalized });
    commitStates(map);
  };

  const updateAuto = (token: ThemeToken, checked: boolean): void => {
    const previous = statesRef.current;
    const map = new Map(previous);
    if (checked) {
      const autoMap = new Map(previous);
      const current =
        previous.get(token) ?? createInitialTokenState(token, previous);
      autoMap.set(token, { ...current, auto: true });
      map.set(token, {
        auto: true,
        manual: normalizeHsvaForToken(
          token,
          rgbaToHsva(resolveToken(token, autoMap)),
        ),
      });
    } else {
      map.set(token, {
        auto: false,
        manual: normalizeHsvaForToken(
          token,
          rgbaToHsva(resolveToken(token, previous)),
        ),
      });
    }
    commitStates(map);
  };

  const toggleSimpleMode = (enabled: boolean): void => {
    setSimpleMode(enabled);
    if (enabled) setTargets([...SEED_TOKENS]);
  };

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      className="theme-creator-modal"
      overlayClassName="theme-creator-modal-overlay"
      labelledBy="theme-creator-title"
    >
      <div className="theme-creator-shell">
        <div className="theme-creator-header">
          <AppModalTitle
            id="theme-creator-title"
            className="theme-creator-title"
          >
            {t("settings.theme.creator.title")}
          </AppModalTitle>
          <div className="theme-creator-header-actions">
            <div className="theme-creator-simple-mode">
              <span>{t("settings.theme.creator.simpleMode")}</span>
              <Toggle
                checked={simpleMode}
                label={t("settings.theme.creator.simpleMode")}
                onCheckedChange={toggleSimpleMode}
              />
            </div>
            <button
              type="button"
              className="settings-modal-close"
              onClick={() => onOpenChange(false)}
              aria-label={t("common.close")}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="theme-creator-body">
          <div className="theme-creator-grid">
            {targets.slice(0, SLOT_COUNT).map((target, index) => {
              const state = states.get(target);
              const auto = state?.auto ?? false;
              const hsva =
                state && !state.auto
                  ? state.manual
                  : rgbaToHsva(palette.colors[target]);
              const targetLabel = simpleMode
                ? (simpleLabels[target as SeedToken] ?? tokenLabel(target))
                : tokenLabel(target);
              const isSeed = (SEED_TOKENS as readonly ThemeToken[]).includes(
                target,
              );

              return (
                <ColorPicker
                  key={index}
                  target={target}
                  targetLabel={targetLabel}
                  options={options}
                  hsva={hsva}
                  onChange={(next) => updateColor(target, next)}
                  onTargetChange={(next) => selectTarget(index, next)}
                  targetSelectDisabled={simpleMode}
                  showAutoSet={!isSeed}
                  auto={auto}
                  onAutoChange={(checked) => updateAuto(target, checked)}
                  alphaEnabled={ALPHA_TOKENS.has(target)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </AppModal>
  );
}
