// A small reader for the markdown in docs/zakat-rules.md, so that the Rules &
// Sources page shows the document's own words. It knows only what that document
// uses: headings, paragraphs, quotes, lists, tables, bold text and links. It
// builds plain data, never HTML, and a link is kept only if it is http or https.

export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; children: Inline[] }
  | { type: "link"; text: string; href: string };

export type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string; id: string }
  | { type: "paragraph"; inline: Inline[]; ruleId?: string }
  | { type: "quote"; inline: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | {
      type: "table";
      header: Inline[][];
      rows: Inline[][][];
      /** Each row's anchor, from its section and its first cell, so a form can link to it. */
      rowIds: (string | undefined)[];
    };

/** The heading's anchor, in the way GitHub makes it: "6. Bank deduction" is "6-bank-deduction". */
export const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s/g, "-");

/** The anchor of a numbered rule such as "5.2". */
export const ruleAnchor = (id: string) => `rule-${id.replace(".", "-")}`;

/** The anchor of a table row: section 3's "Cash at home" is "section-3-cash-at-home". */
export const rowAnchor = (section: string, firstCell: string) =>
  `section-${section}-${slug(firstCell)}`;

/** The words of some inline text, without bold or link marks. */
export function plainText(inline: Inline[]): string {
  return inline
    .map((part) => (part.type === "bold" ? plainText(part.children) : part.text))
    .join("");
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/;

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let rest = text;

  while (rest.length > 0) {
    const bold = rest.indexOf("**");
    const closing = bold === -1 ? -1 : rest.indexOf("**", bold + 2);
    const link = LINK.exec(rest);
    const linkAt = link ? link.index : -1;

    const useBold = bold !== -1 && closing !== -1 && (linkAt === -1 || bold < linkAt);
    if (!useBold && linkAt === -1) {
      parts.push({ type: "text", text: rest });
      break;
    }

    const at = useBold ? bold : linkAt;
    if (at > 0) parts.push({ type: "text", text: rest.slice(0, at) });

    if (useBold) {
      parts.push({ type: "bold", children: parseInline(rest.slice(bold + 2, closing)) });
      rest = rest.slice(closing + 2);
    } else {
      const [whole, label, href] = link!;
      parts.push(
        /^https?:\/\//.test(href)
          ? { type: "link", text: label, href }
          : { type: "text", text: label },
      );
      rest = rest.slice(linkAt + whole.length);
    }
  }
  return parts;
}

const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

const isBlockStart = (line: string) =>
  /^(#{1,3} |\||> ?|- |\d+\. )/.test(line) || line.trim() === "";

/** The number of a rule that a paragraph opens with in bold, such as "**Rule 2.4, ...**". */
export function ruleIdOf(inline: Inline[]): string | undefined {
  const first = inline[0];
  if (first?.type !== "bold") return undefined;
  const text = first.children[0];
  return text?.type === "text" ? /^Rule (\d+\.\d+)\b/.exec(text.text)?.[1] : undefined;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  // The number of the section being read, for the anchors of table rows.
  let section: string | undefined;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i++;
      continue;
    }

    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      const text = heading[2].trim();
      if (heading[1].length === 2) section = /^(\d+)\./.exec(text)?.[1];
      blocks.push({ type: "heading", level: heading[1].length as 1 | 2 | 3, text, id: slug(text) });
      i++;
    } else if (line.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
      const body = rows.filter((row) => !/^\|[\s:|-]+\|?$/.test(row));
      const [header, ...rest] = body;
      const parsed = rest.map((row) => cells(row).map(parseInline));
      blocks.push({
        type: "table",
        header: cells(header).map(parseInline),
        rows: parsed,
        rowIds: parsed.map((row) => (section ? rowAnchor(section, plainText(row[0])) : undefined)),
      });
    } else if (/^> ?/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^> ?/.test(lines[i])) quoted.push(lines[i++].replace(/^> ?/, ""));
      blocks.push({ type: "quote", inline: parseInline(quoted.join(" ").trim()) });
    } else if (/^(- |\d+\. )/.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const marker = ordered ? /^\d+\. / : /^- (\[[ x]\] )?/;
      const items: Inline[][] = [];
      while (i < lines.length && (ordered ? /^\d+\. / : /^- /).test(lines[i])) {
        items.push(parseInline(lines[i++].replace(marker, "").trim()));
      }
      blocks.push({ type: "list", ordered, items });
    } else {
      const paragraph: string[] = [line];
      i++;
      while (i < lines.length && !isBlockStart(lines[i])) paragraph.push(lines[i++]);
      const inline = parseInline(paragraph.join(" ").trim());
      blocks.push({ type: "paragraph", inline, ruleId: ruleIdOf(inline) });
    }
  }
  return blocks;
}

/** Every http or https link in the blocks, in order, without repeats. */
export function linksIn(blocks: Block[]): { text: string; href: string }[] {
  const found = new Map<string, string>();
  const visit = (inline: Inline[]) => {
    for (const part of inline) {
      if (part.type === "link" && !found.has(part.href)) found.set(part.href, part.text);
      if (part.type === "bold") visit(part.children);
    }
  };
  for (const block of blocks) {
    if (block.type === "paragraph" || block.type === "quote") visit(block.inline);
    if (block.type === "list") block.items.forEach(visit);
    if (block.type === "table") [block.header, ...block.rows].forEach((row) => row.forEach(visit));
  }
  return [...found].map(([href, text]) => ({ href, text }));
}
