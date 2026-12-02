// A small reader of robots.txt, so that a Pakistani rate site is read only where
// it allows automated reading. It looks at the group for every robot ("*") and
// at a group named for this app, if there is one.

/** The name this app gives itself when it reads a page. */
export const ROBOT_NAME = "zakat-app";

interface Group {
  agents: string[];
  disallow: string[];
  allow: string[];
}

function groups(text: string): Group[] {
  const found: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], disallow: [], allow: [] };
        found.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (current && field === "disallow" && value !== "") current.disallow.push(value);
    if (current && field === "allow" && value !== "") current.allow.push(value);
  }
  return found;
}

/** True when robots.txt lets this app read the path. The longest matching rule wins; a tie allows. */
export function robotsAllows(text: string, path: string, robot = ROBOT_NAME): boolean {
  const all = groups(text);
  const own = all.filter((group) => group.agents.includes(robot.toLowerCase()));
  const chosen = own.length > 0 ? own : all.filter((group) => group.agents.includes("*"));

  let verdict = true;
  let length = -1;
  for (const group of chosen) {
    for (const [rules, allowed] of [
      [group.allow, true],
      [group.disallow, false],
    ] as const) {
      for (const rule of rules) {
        if (path.startsWith(rule) && (rule.length > length || (rule.length === length && allowed))) {
          verdict = allowed;
          length = rule.length;
        }
      }
    }
  }
  return verdict;
}
