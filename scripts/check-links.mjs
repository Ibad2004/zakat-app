#!/usr/bin/env node
// Checks every source link in docs/zakat-rules.md, the one place the links are
// written. The forms' "Why?" notes use the same addresses, and a test keeps
// them in the document.
//
// Usage: node scripts/check-links.mjs [--json out.json]
//
// It asks politely: one request a second, a clear User-Agent, redirects
// followed, 15 seconds at most per page. A site that answers 403 or 429 is
// listed for checking by hand, never as broken, and nothing tries to get
// around the refusal. Plain Node 22, no packages.
import { readFileSync, writeFileSync } from "node:fs";

const RULES_FILE = new URL("../docs/zakat-rules.md", import.meta.url);
const USER_AGENT = "zakat-app-link-check/1.0";
const TIMEOUT_MS = 15_000;
const GAP_MS = 1_000;
const MAX_BODY = 512 * 1024;

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Every link in the document, once, with the rule or table row it supports. */
export function readLinks(source) {
  const links = new Map();
  let section = "";
  for (const line of source.replace(/\r\n/g, "\n").split("\n")) {
    const heading = /^## (\d+)\./.exec(line);
    if (heading) section = heading[1];
    for (const [, text, href] of line.matchAll(LINK)) {
      const rule = /\*\*Rule (\d+\.\d+)\b/.exec(line)?.[1];
      const row = line.startsWith("|") ? line.split("|")[1].trim().replaceAll("**", "") : null;
      const where = rule
        ? `Rule ${rule}`
        : row
          ? `Section ${section}, row "${row}"`
          : `Section ${section}`;
      const entry = links.get(href) ?? { href, texts: new Set(), where: new Set(), context: "" };
      entry.texts.add(text);
      entry.where.add(where);
      entry.context += ` ${line.replace(LINK, "$1")}`;
      links.set(href, entry);
    }
  }
  return [...links.values()];
}

const STOP = new Set(
  `the and for with that this from what when does have has are was were not but any all can
  how who why which into your you our their they them its it is on in of to or an a be as at by
  do if no so up use used uses fatwa fatwas zakat zakah zaakat zakaat hanafi islamqa darul uloom
  deoband darulifta binoria jamia iftaa ifta mufti shaykh askimam qibla mathabah seekersguidance
  answers fiqh source sources citing page rule rules section counted counts count question
  pakistan news dawn http https www com org`.split(/\s+/),
);

const words = (text) =>
  new Set(
    text
      .toLowerCase()
      .replace(/&[a-z#0-9]+;/g, " ")
      .split(/[^a-z]+/)
      .filter((word) => word.length > 3 && !STOP.has(word))
      // Plural and singular are the same topic.
      .map((word) => word.replace(/(ies|es|s)$/, "")),
  );

/** Words the page title shares with the rule. None at all is worth a look. */
export function topicOverlap(title, context) {
  const fromRule = words(context);
  return [...words(title)].filter((word) => fromRule.has(word));
}

const decode = (text) =>
  text
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function readStart(response) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (size < MAX_BODY) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

async function check(link) {
  const result = { status: null, finalUrl: null, title: "", heading: "", verdict: "", note: "" };
  try {
    const response = await fetch(link.href, {
      redirect: "follow",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/pdf;q=0.9,*/*;q=0.5" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    result.status = response.status;
    result.finalUrl = response.url;
    const type = response.headers.get("content-type") ?? "";
    if (type.includes("html")) {
      const html = await readStart(response);
      result.title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
      result.heading = decode(/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? "");
    } else {
      result.title = `(${type.split(";")[0] || "no content type"})`;
      await response.body?.cancel().catch(() => {});
    }
  } catch (error) {
    result.note = error.name === "TimeoutError" ? "no answer in 15 seconds" : String(error.cause?.code ?? error.message);
  }

  if (result.status === 403 || result.status === 429) {
    result.verdict = "could not be checked automatically";
  } else if (result.status === null) {
    result.verdict = "could not be checked automatically";
  } else if (result.status === 404 || result.status === 410) {
    result.verdict = "broken";
  } else if (result.status >= 400) {
    result.verdict = `error ${result.status}`;
  } else {
    const redirected = result.finalUrl && result.finalUrl !== new URL(link.href).href;
    result.verdict = redirected ? "redirects" : "ok";
    if (result.title && !result.title.startsWith("(")) {
      const shared = topicOverlap(`${result.title} ${result.heading}`, link.context);
      result.shared = shared;
      if (shared.length === 0) result.flag = "title shares no topic word with the rule";
    }
  }
  return result;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cell = (text) => String(text ?? "").replaceAll("|", "\\|");

async function main() {
  const jsonAt = process.argv.indexOf("--json");
  const links = readLinks(readFileSync(RULES_FILE, "utf8"));
  const rows = [];
  for (const [index, link] of links.entries()) {
    if (index > 0) await sleep(GAP_MS);
    const result = await check(link);
    rows.push({ ...link, texts: [...link.texts], where: [...link.where], ...result });
    process.stderr.write(`${index + 1}/${links.length} ${result.status ?? "-"} ${link.href}\n`);
  }

  const out = (line = "") => process.stdout.write(`${line}\n`);
  out(`# Link check, ${new Date().toISOString().slice(0, 10)}`);
  out();
  out("| Rule | Link text | Address | Status | Final address | Page title | Result |");
  out("| --- | --- | --- | --- | --- | --- | --- |");
  for (const row of rows) {
    out(
      `| ${cell(row.where.join("; "))} | ${cell(row.texts.join("; "))} | ${cell(row.href)} | ${row.status ?? cell(row.note)} | ${cell(row.finalUrl === row.href ? "same" : row.finalUrl)} | ${cell(row.title)} | ${cell(row.verdict)}${row.flag ? ", flagged" : ""} |`,
    );
  }

  const list = (title, picked, describe) => {
    out();
    out(`## ${title}`);
    out();
    if (picked.length === 0) out("None.");
    for (const row of picked) out(`- ${describe(row)}`);
  };
  list("Possibly about a different topic (check by hand)", rows.filter((r) => r.flag), (r) =>
    `${r.where.join("; ")}: ${r.href}, title "${r.title}"`,
  );
  list("Could not be checked automatically (check by hand)", rows.filter((r) => r.verdict.startsWith("could not")), (r) =>
    `${r.where.join("; ")}: ${r.href} (${r.status ?? r.note})`,
  );
  list("Broken", rows.filter((r) => r.verdict === "broken" || r.verdict.startsWith("error")), (r) =>
    `${r.where.join("; ")}: ${r.href} (${r.status})`,
  );
  list("Redirects (use the final address)", rows.filter((r) => r.verdict === "redirects"), (r) =>
    `${r.href} -> ${r.finalUrl}`,
  );

  if (jsonAt > 0) writeFileSync(process.argv[jsonAt + 1], JSON.stringify(rows, null, 2));
}

// Run only when called as a script, not when a test imports it.
if (process.argv[1]?.endsWith("check-links.mjs")) {
  await main();
}
