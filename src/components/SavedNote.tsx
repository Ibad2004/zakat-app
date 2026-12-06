"use client";

// A quiet line in the top bar while the Calculate page is open.
import { usePathname } from "next/navigation";
import styles from "./AppShell.module.css";

export function SavedNote() {
  const path = usePathname();
  if (path !== "/calculate") return null;
  return <span className={styles.saved}>Saved on this device</span>;
}
