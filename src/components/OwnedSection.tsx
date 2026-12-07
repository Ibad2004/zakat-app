"use client";

// "What you have" on the Calculate page: the tiles. The common ones come first;
// the rarer situations are under "More situations", unless Settings shows all
// options. Each ticked tile adds its own part to the page. Unticking a tile
// takes its part away and keeps what was typed in it, for when it is ticked
// again.
import type { AssetStepId } from "@/lib/draft/draft";
import { COMMON_TILES, ownedCount, RARE_TILES, setTile, tileLabel } from "@/lib/draft/flow";
import { useDraft } from "@/lib/draft/useDraft";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { ErrorText } from "./Field";
import styles from "./form.module.css";
import { RuleLink } from "./RuleLink";
import { TickIcon, TileIcon } from "./TileIcon";
import tiles from "./tiles.module.css";

export function OwnedSection({ errorFor }: { errorFor: (field: string) => string | undefined }) {
  const [draft, update] = useDraft();
  const { showAll } = usePrefs();

  const selected = (step: AssetStepId) => draft.owned?.[step] === true;
  const count = ownedCount(draft);
  const showRare = showAll || draft.moreShown || RARE_TILES.some(selected);

  const toggle = (step: AssetStepId) => update((old) => setTile(old, step, !selected(step)));

  const clearAll = () =>
    update((old) =>
      Object.keys(old.owned ?? {}).reduce(
        (value, step) => setTile(value, step as AssetStepId, false),
        old,
      ),
    );

  const tile = (step: AssetStepId) => (
    <button
      key={step}
      type="button"
      className={tiles.tile}
      aria-pressed={selected(step)}
      // The message under the tiles, when nothing is ticked.
      aria-describedby={errorFor("tiles") ? "tiles-error" : undefined}
      onClick={() => toggle(step)}
    >
      <span className={tiles.icon}>
        <TileIcon id={step} />
      </span>
      <span className={tiles.name}>{tileLabel(step)}</span>
      <span className={tiles.tick}>
        <TickIcon />
      </span>
    </button>
  );

  return (
    <>
      <p className={styles.muted}>
        Tick everything that applies. You will only be asked about what you tick. If you untick
        something, what you typed for it is kept in case you tick it again.
      </p>

      <div className={tiles.count}>
        <p role="status" className="tabular-nums">
          {count} selected
        </p>
        <button type="button" className={tiles.clear} onClick={clearAll} disabled={count === 0}>
          Clear all
        </button>
      </div>

      <div id="tiles" className={tiles.groups}>
        <div role="group" aria-label="What you have" className={tiles.grid}>
          {COMMON_TILES.map(tile)}
        </div>
        {showRare ? (
          <fieldset className={tiles.group}>
            <legend>More situations</legend>
            <div className={tiles.grid}>{RARE_TILES.map(tile)}</div>
          </fieldset>
        ) : (
          <button
            type="button"
            className={tiles.more}
            onClick={() => update((old) => ({ ...old, moreShown: true }))}
          >
            More situations
          </button>
        )}
      </div>
      <ErrorText id="tiles" error={errorFor("tiles")} />

      <div className={tiles.info}>
        <h3>Things you use yourself</h3>
        <p>
          Things you use yourself, such as your house, car, clothes and phone, are not counted.
        </p>
        <p>
          See <RuleLink id="4" /> of the rules.
        </p>
      </div>
    </>
  );
}
