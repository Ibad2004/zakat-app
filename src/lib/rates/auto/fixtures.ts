// Test pages shaped like the real ones, with the made-up values the task gave for
// 30 Nov 2026: 24K Rs 388,836 per tola, 22K Rs 356,425, silver Rs 4,878.
// Tests only. No test reads a real site.

export interface GoldRows {
  "24": [string, string];
  "22": [string, string];
  "21": [string, string];
  "18": [string, string];
}

/** [per tola, per 10 grams]. The 10 gram figures are the tola figures divided by 1.1664. */
export const SARAFA_30_NOV: GoldRows = {
  "24": ["Rs. 388,836", "Rs. 333,366"],
  "22": ["Rs. 356,425", "Rs. 305,582"],
  "21": ["Rs. 340,232", "Rs. 291,695"],
  "18": ["Rs. 291,627", "Rs. 250,023"],
};

export function goldPage(
  rows: GoldRows = SARAFA_30_NOV,
  updated = "Updated on Mon, Nov 30 2026, 06:10 PKT",
): string {
  const line = (karat: string, [tola, ten]: [string, string]) => `
                    <tr>
                        <td>${karat}K</td>
                        <td class="txt_red">${tola}</td>
                        <td>${ten}</td>
                    </tr>`;
  return `<html><body>
    <div class="section mb_25">
        <div class="section_title"><h2>Gold Rates in Pakistan 30 November, 2026</h2></div>
        <table class="table c_table">
                <thead><tr><th>Purity</th><th>Tola</th><th>10 Gram</th></tr></thead>
                <tbody>${line("24", rows["24"])}${line("22", rows["22"])}${line("21", rows["21"])}
                    <tr>
                        <td>20K</td>
                        <td class="txt_red">Rs 311,069</td>
                        <td>Rs. 266,700</td>
                    </tr>${line("18", rows["18"])}
                    <tr>
                        <td colspan="3"><div class="source_txt">Source: All Pakistan Gems and Jewellers Sarafa Association (APGJSA) • ${updated}</div></td>
                    </tr>
                </tbody>
            </table>
    </div></body></html>`;
}

export function silverPage(
  tola = "Rs. 4,878",
  tenGrams = "Rs. 4,182",
  updated = "Updated: Nov 30, 2026 at 01:21 AM (PKT)",
): string {
  return `<html><body>
    <h1>Silver Rate in Pakistan Today Live Updates</h1>
    <div class="source_txt">Source: All Pakistan Gems and Jewellers Sarafa Association (APGJSA) • ${updated}</div>
    <table class="history"> <thead> <tr> <th scope="col">DATE</th> <th scope="col" class="right">PER TOLA</th> <th scope="col" class="right">10 GRAMS</th> </tr> </thead>
      <tbody> <tr> <th>Nov 30, 26</th> <td class="right td-strong">${tola}</td> <td class="right td-muted">${tenGrams}</td> <td class="right"></td> </tr>
      <tr> <th>Nov 29, 26</th> <td class="right td-strong">Rs. 4,900</td> <td class="right td-muted">Rs. 4,201</td> <td class="right"></td> </tr> </tbody> </table>
    </body></html>`;
}

export const ROBOTS_OPEN = "User-agent: *\nDisallow: /web/\nDisallow: /islam/autocomp/\n";
export const ROBOTS_CLOSED = "User-agent: *\nDisallow: /\n";

/** What the provider answers, with made-up values. */
export function providerBody(changes: Record<string, unknown> = {}) {
  return {
    ounce_price_usd: "3664.95",
    gmt_ounce_price_usd_updated: "30-11-2026 03:05:00 am",
    usd_to_pkr: "276.30",
    silver_ounce_price_usd: "44.71",
    ...changes,
  };
}

/** A fetch that answers from a table of pages, and fails for any other address. */
export function fakeFetch(pages: Record<string, () => Response | Promise<Response>>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const page = pages[url];
    if (!page) throw new TypeError("fetch failed: no such test page");
    return page();
  }) as typeof fetch;
  return { fetcher, calls };
}

export const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/html" } });
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
