// A list of cards, each one entry, with its add button and running total.
import type { ReactNode } from "react";
import type { AssetStepId, Draft } from "@/lib/draft/draft";
import { draftStore } from "@/lib/draft/store";
import { AddButton, addItem, change, RemoveButton, useAddId } from "./AssetSteps";
import { Card } from "./Card";
import styles from "./form.module.css";

/** The draft's lists that this component can show. */
export type ListKey =
  | "moneyOwed"
  | "shares"
  | "prizeBonds"
  | "plots"
  | "committees"
  | "providentFunds"
  | "dueDebts"
  | "loans";

export function ItemList<Key extends ListKey>({
  draft,
  step,
  list,
  blank,
  title,
  addLabel,
  addId: givenAddId,
  idPrefix,
  addError,
  total,
  children,
}: {
  draft: Draft;
  step: AssetStepId;
  list: Key;
  /** A new, empty entry. */
  blank: (id: number) => Draft[Key][number];
  /** Names each card, before its number. */
  title: string;
  addLabel: string;
  addId?: string;
  /** The start of each entry's field ids. Its first field is "<prefix>-<id>-name". */
  idPrefix: string;
  addError?: string;
  /** The running total, shown once there is an entry. */
  total: ReactNode;
  children: (
    item: Draft[Key][number],
    set: (changes: Partial<Draft[Key][number]>) => void,
  ) => ReactNode;
}) {
  // The form's own add id, unless this is a second list on the form.
  const formAddId = useAddId();
  const addId = givenAddId ?? formAddId;
  const items: Draft[Key][number][] = draft[list];
  const save = (next: Draft[Key][number][]) =>
    change(step, { [list]: next } as Partial<Draft>);

  return (
    <>
      {items.map((item, index) => (
        <Card key={item.id}>
          <fieldset className={`${styles.fieldset} ${styles.stack}`}>
            <legend>
              {title} {index + 1}
            </legend>
            {children(item, (changes) =>
              save(items.map((other) => (other.id === item.id ? { ...other, ...changes } : other))),
            )}
            <RemoveButton
              what={`${title.toLowerCase()} ${index + 1}`}
              focus={addId}
              onRemove={() => save(items.filter((other) => other.id !== item.id))}
            />
          </fieldset>
        </Card>
      ))}
      <AddButton
        id={addId}
        label={addLabel}
        error={addError}
        onAdd={() =>
          addItem(
            step,
            (id) => ({ [list]: [...draftStore.get()[list], blank(id)] }) as Partial<Draft>,
            `${idPrefix}-#-name`,
          )
        }
      />
      {items.length > 0 && <p className={`${styles.total} tabular-nums`}>{total}</p>}
    </>
  );
}
