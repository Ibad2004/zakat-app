"use client";

// The reminder at the top of Home, Calculate and Result, from 30 days before the
// zakat date up to the day itself. "Hide for today" is kept on the device and
// lapses the next day.
import { reminderFor, reminderText } from "@/lib/reminders/reminders";
import { setPrefs } from "@/lib/prefs/prefs";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { todayLocal } from "@/lib/draft/zakatYear";
import { useAppData, useHydrated } from "@/lib/storage/useStorage";
import styles from "./reminder.module.css";
import { CalendarIcon } from "./Icons";

export function ReminderBanner({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const { draft } = useAppData();
  const { reminderHiddenOn } = usePrefs();
  if (!hydrated) return null;

  const today = todayLocal();
  const reminder = reminderFor(draft, today);
  if (!reminder || reminderHiddenOn === today) return null;

  return (
    <div
      role="status"
      aria-label="Reminder"
      className={[styles.banner, "no-print", className].filter(Boolean).join(" ")}
    >
      <span className={styles.icon}>
        <CalendarIcon />
      </span>
      <p>{reminderText(reminder)}</p>
      <button
        type="button"
        className={styles.hide}
        onClick={() => setPrefs({ reminderHiddenOn: today })}
      >
        Hide for today
      </button>
    </div>
  );
}
