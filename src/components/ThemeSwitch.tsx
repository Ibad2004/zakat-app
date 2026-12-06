"use client";

// The spec's segmented control: real buttons with aria-pressed in a labelled group.
import { useId, useSyncExternalStore } from "react";
import { THEME_CHOICES, type ThemeChoice } from "@/lib/theme/theme";
import { getThemeChoice, setThemeChoice, subscribeToThemeChoice } from "@/lib/theme/theme-store";
import styles from "./ThemeSwitch.module.css";

const LABELS: Record<ThemeChoice, string> = {
  system: "Automatic",
  light: "Light",
  dark: "Dark",
};

/** The server cannot know the saved choice. */
const serverChoice = (): ThemeChoice => "system";

export function ThemeSwitch() {
  const labelId = useId();
  const choice = useSyncExternalStore(subscribeToThemeChoice, getThemeChoice, serverChoice);

  return (
    <div className={styles.wrapper}>
      <span id={labelId} className={styles.label}>
        Theme
      </span>
      <div role="group" aria-labelledby={labelId} className={styles.group}>
        {THEME_CHOICES.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.option}
            aria-pressed={choice === option}
            onClick={() => setThemeChoice(option)}
          >
            {LABELS[option]}
          </button>
        ))}
      </div>
    </div>
  );
}
