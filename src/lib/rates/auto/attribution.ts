// The credit link a provider asks for wherever its prices are shown. This file
// holds no key and is safe for the browser.

/** The name shown with MetalCharts prices. */
export const METALCHARTS_SOURCE = "MetalCharts";

export interface Attribution {
  text: string;
  href: string;
}

/**
 * MetalCharts free plan (terms read on 5 Dec 2026, https://metalcharts.org/api-terms):
 * wherever its prices are shown publicly, a visible link to metalcharts.org must be
 * next to or under them, with the words "Metal prices by MetalCharts".
 */
export const METALCHARTS_ATTRIBUTION: Attribution = {
  text: "Metal prices by MetalCharts",
  href: "https://metalcharts.org",
};

/** The link to show with prices from this source, or null when none is asked for. */
export function attributionFor(source: string): Attribution | null {
  return source === METALCHARTS_SOURCE ? METALCHARTS_ATTRIBUTION : null;
}
