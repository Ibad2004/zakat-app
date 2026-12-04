"use client";

// "What do you own?": tiles in groups. The forms that follow are the ticked ones.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AssetStepId } from "@/lib/draft/draft";
import {
  clearStepData,
  flowSteps,
  ownedCount,
  setTile,
  TILE_GROUPS,
  tileLabel,
  TILES,
  ticksWithEntries,
} from "@/lib/draft/flow";
import { inSentence, stepHref } from "@/lib/draft/steps";
import { draftStore } from "@/lib/draft/store";
import { useDraft, useRecordVisit } from "@/lib/draft/useDraft";
import { DRAFT_MESSAGES } from "@/lib/draft/validate";
import { Button } from "./Button";
import { ConfirmPanel } from "./ConfirmPanel";
import { ErrorText } from "./Field";
import { BackLink, useStepForm } from "./flow-parts";
import styles from "./form.module.css";
import { RuleLink } from "./RuleLink";
import { TickIcon, TileIcon } from "./TileIcon";
import tiles from "./tiles.module.css";

type Pending = { kind: "tile"; step: AssetStepId } | { kind: "all"; steps: AssetStepId[] };

export function OwnedScreen({ fromReview }: { fromReview: boolean }) {
  const [draft, update] = useDraft();
  useRecordVisit("owned");
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);

  const selected = (step: AssetStepId) => draft.owned?.[step] === true;
  const count = ownedCount(draft);
  const first = flowSteps(draft)[0];
  const next = fromReview ? "/review" : stepHref(first.id);

  const { errorFor, errorCount, submit } = useStepForm(
    () =>
      ownedCount(draftStore.get()) > 0
        ? []
        : [{ field: "tiles", message: DRAFT_MESSAGES.chooseOne }],
    () => router.push(next),
  );

  const toggle = (step: AssetStepId) => {
    if (!selected(step)) return update((old) => setTile(old, step, true));
    // Unticking something that has data asks first.
    if (ticksWithEntries(draft, [step]).length > 0) return setPending({ kind: "tile", step });
    update((old) => setTile(clearStepData(old, step), step, false));
  };

  const clearAll = () => {
    const withData = ticksWithEntries(
      draft,
      TILES.map((tile) => tile.id),
    );
    if (withData.length > 0) return setPending({ kind: "all", steps: withData });
    update((old) => ({ ...old, owned: {} }));
  };

  const drop = (steps: AssetStepId[], clearTiles: boolean) => {
    update((old) => {
      const cleared = steps.reduce((value, step) => clearStepData(value, step), old);
      return clearTiles
        ? { ...cleared, owned: {} }
        : steps.reduce((value, step) => setTile(value, step, false), cleared);
    });
    setPending(null);
  };

  const names = (steps: AssetStepId[]) =>
    steps.map((step) => inSentence(tileLabel(step))).join(", ");

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.wizardTop}>
        <BackLink href={fromReview ? "/review" : "/setup"} />
      </div>
      <h1 className={styles.title}>What do you own?</h1>
      <p className={styles.muted}>
        Tick everything that applies. You will only be asked about what you tick.
      </p>

      <div className={tiles.count}>
        <p role="status" className="tabular-nums">
          {count} selected
        </p>
        <button type="button" className={tiles.clear} onClick={clearAll} disabled={count === 0}>
          Clear all
        </button>
      </div>

      {pending && (
        <ConfirmPanel
          question={
            pending.kind === "tile"
              ? `Remove what you entered for ${inSentence(tileLabel(pending.step))}?`
              : "Clear all and remove what you entered?"
          }
          confirmLabel={pending.kind === "tile" ? "Untick and remove it" : "Clear all and remove it"}
          onCancel={() => setPending(null)}
          onConfirm={() =>
            pending.kind === "tile" ? drop([pending.step], false) : drop(pending.steps, true)
          }
        >
          <p>
            {pending.kind === "tile"
              ? "Unticking this removes the entries you made for it."
              : `This removes the entries you made for: ${names(pending.steps)}.`}
          </p>
        </ConfirmPanel>
      )}

      <div id="tiles" className={tiles.groups}>
        {TILE_GROUPS.map((group) => (
          <fieldset key={group.id} className={tiles.group}>
            <legend>{group.title}</legend>
            <div className={tiles.grid}>
              {group.tiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  className={tiles.tile}
                  aria-pressed={selected(tile.id)}
                  // The message under the tiles, when nothing is ticked.
                  aria-describedby={errorFor("tiles") ? "tiles-error" : undefined}
                  onClick={() => toggle(tile.id)}
                >
                  <span className={tiles.icon}>
                    <TileIcon id={tile.id} />
                  </span>
                  <span className={tiles.name}>{tile.label}</span>
                  <span className={tiles.tick}>
                    <TickIcon />
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <ErrorText id="tiles" error={errorFor("tiles")} />

      <div className={tiles.info}>
        <h2>Things you use yourself</h2>
        <p>
          Things you use yourself, such as your house, car, clothes and phone, are not counted.
        </p>
        <p>
          See <RuleLink id="4" /> of the rules.
        </p>
      </div>

      <div className={styles.actions}>
        {errorCount > 0 && <ErrorText id="form" alert error="Check the fields marked above" />}
        <Button type="submit">
          {fromReview ? "Back to review" : `Next: ${inSentence(first.topic)}`}
        </Button>
      </div>
    </form>
  );
}
