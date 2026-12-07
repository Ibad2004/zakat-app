// For tests: open a part of the Calculate page the way a person does, by
// pressing its header. Only one part is open at a time.
import { act, fireEvent } from "@testing-library/react";
import { sectionId, type Section } from "@/lib/draft/steps";

/** The header button of a part of the Calculate page. */
export const partHeader = (section: Section) =>
  document.getElementById(`${sectionId(section)}-header`) as HTMLButtonElement | null;

export const isOpen = (section: Section) => partHeader(section)?.getAttribute("aria-expanded") === "true";

/** Opens a part, unless it is open already. */
export function openPart(section: Section) {
  const header = partHeader(section);
  if (!header) throw new Error(`No part ${section} on the page`);
  if (header.getAttribute("aria-expanded") !== "true") act(() => fireEvent.click(header));
}
