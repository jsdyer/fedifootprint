// Each strip uses one software label and one edition of the country export.
import {fmt, percent, ranked, share} from "../web/model.mjs";

const paletteSize = 5;
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
});

export function legendCountries(weeks) {
  // Keep the same colours across all dates and both display modes.
  const peaks = new Map();
  for (const {summary} of weeks) {
    for (const row of summary.groups.values()) {
      peaks.set(row.name, Math.max(peaks.get(row.name) ?? 0,
        share(row.servers, summary.totals.servers) ?? 0,
        share(row.active, summary.totals.active) ?? 0));
    }
  }
  return [...peaks].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, paletteSize).map(([country]) => country);
}

export function renderHostingMix(label, weeks, {esc, link, table}) {
  const countries = legendCountries(weeks);
  const slots = new Map(countries.map((country, i) => [country, i]));
  const hasOther = weeks.some(w => [...w.summary.groups.keys()].some(c => !slots.has(c)));
  const defaultMetric = weeks.some(w => w.summary.totals.active > 0) ? "active" : "servers";
  const symbol = (i) => '<i class="swatch mix-' + i + '" aria-hidden="true"></i>';
  const legend = countries.map((country, i) => symbol(i) + esc(country));
  if (hasOther) legend.push(symbol("other") + "Other countries");

  function strip(summary, metric) {
    const total = summary.totals[metric];
    let band;
    if (!summary.groups.size) {
      band = '<span class="mix-empty">No row in export</span>';
    } else if (!total) {
      band = '<span class="mix-empty">Zero reported activity</span>';
    } else {
      const amounts = countries.map(country => summary.groups.get(country)?.[metric] ?? 0);
      const rest = total - amounts.reduce((a, b) => a + b, 0);
      const parts = [...amounts, rest].map((n, i) => {
        if (!n) return "";
        const colour = i === countries.length ? "other" : i;
        const text = (countries[i] ?? "Other countries") + " · " + fmt(n) + " (" + percent(share(n, total)) + ")";
        return '<span class="mix-segment mix-' + colour + '" style="width:' + share(n, total) + '%" title="' + esc(text) + '"></span>';
      }).join("");
      band = '<span class="mix-band" aria-hidden="true">' + parts + '</span>';
    }
    return '<span class="mix-values metric-' + metric + '">' + band +
      '<span class="mix-total">' + (summary.groups.size ? fmt(total) : "—") + '</span></span>';
  }

  function weekRow({date, summary, source}) {
    const rows = ranked(summary, "servers").map(row => [
      symbol(slots.get(row.name) ?? "other") + esc(row.name),
      fmt(row.servers), esc(percent(share(row.servers, summary.totals.servers))),
      fmt(row.active), esc(percent(share(row.active, summary.totals.active)))
    ]);
    const detail = rows.length ? table("Country counts for " + label + " · " + date,
      ["Hosting country", "Servers", "Share", "Active accounts", "Share"], rows) :
      '<p>This export contains no row for ' + esc(label) + '.</p>';
    return '<details class="mix-week"><summary><time datetime="' + date + '">' +
      dateLabel.format(new Date(date + "T00:00:00Z")) + '</time>' +
      strip(summary, "servers") + strip(summary, "active") +
      '<span class="mix-chevron" aria-hidden="true"></span></summary><div class="mix-evidence">' +
      detail + link(source, "FediDB country export · " + date) + '</div></details>';
  }

  const recent = weeks.slice(-12);
  const earlier = weeks.slice(0, -12);
  const inputs = [["servers", "Servers"], ["active", "Monthly active accounts"]].map(([key, name]) =>
    '<input class="mix-radio" type="radio" name="mix-measure" id="mix-' + key + '"' +
    (key === defaultMetric ? " checked" : "") + '><label for="mix-' + key + '">' + name + '</label>').join("");
  return '<section id="hosting-mix" aria-labelledby="mix-title"><div class="mix-intro"><h2 id="mix-title">' +
    esc(label) + ' hosting mix</h2><p>Each strip divides one export by hosting country. Select a week to inspect every count.</p></div>' +
    '<fieldset class="mix-board"><legend class="visually-hidden">Compare shares of servers or monthly active accounts</legend>' + inputs +
    '<ul class="mix-key" aria-label="Hosting countries">' + legend.map(item => "<li>" + item + "</li>").join("") + '</ul>' +
    '<div class="mix-head" aria-hidden="true"><span>Export</span><span>Share of weekly total</span><span>Total</span></div>' +
    '<div class="mix-rows">' + recent.map(weekRow).join("") + '</div>' +
    (earlier.length ? '<details class="mix-older"><summary>Earlier exports (' + fmt(earlier.length) + ')</summary>' + earlier.map(weekRow).join("") + '</details>' : '') +
    '</fieldset><p class="mix-note">Shares use the totals for ' + esc(label) + ' in FediDB’s country export for each week. ' +
    (hasOther ? 'Colours identify the five countries with the largest shares reached in either measure. The remaining countries are grouped. ' : '') +
    'Hosting country describes the server location. Monthly account activity windows overlap.</p></section>';
}
