"use client";

// The reminder at the top of Home, Calculate and Result: 30, 7 and 1 day before
// the zakat date, and on the day. Nothing shows without a zakat date. "Hide for
// today" is kept on the device and lapses the next day.
import { reminderFor, reminderText } from "@/lib/reminders/reminders";
import { setPrefs } from "@/lib/prefs/prefs";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { todayLocal } from "@/lib/draft/zakatYear";
import { useAppData, useHydrated } from "@/lib/storage/useStorage";
import styles from "./reminder.module.css";
import { CalendarIcon } from "./Icons";

export function ReminderBanner({
  className,
  frame,
}: {
  className?: string;
  /** A class for a wrapper around the banner, drawn only when the banner shows. */
  frame?: string;
}) {
  const hydrated = useHydrated();
  const { draft } = useAppData();
  const { reminderHiddenOn } = usePrefs();
  if (!hydrated) return null;

  const today = todayLocal();
  const reminder = reminderFor(draft, today);
  if (!reminder || reminderHiddenOn === today) return null;

  const banner = (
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
  return frame ? <div className={`${frame} no-print`}>{banner}</div> : banner;
}
