import { readFileSync, writeFileSync } from "node:fs";

const evidence = "test-results/phase-07-7";
const read = (stage) => JSON.parse(readFileSync(evidence + "/" + stage + "/demo.json", "utf8"));
const before = read("before");
const after = read("after");
if (JSON.stringify(before.profiles) !== JSON.stringify(after.profiles) ||
  before.origin !== after.origin || before.browser !== after.browser)
  throw new Error("The environments do not agree on the comparable browser profiles");
const keys = ["lcp", "cls", "observedBlocking", "ttfb", "transfer", "images", "scripts", "requests"];
const labels = ["LCP ms", "CLS", "Blocking ms", "TTFB ms", "Transferred KiB", "Images KiB", "Scripts KiB", "Resource entries"];
function summary(samples, key) {
  const bytes = key === "transfer" || key === "images" || key === "scripts";
  const values = samples.map((sample) => sample[key] / (bytes ? 1024 : 1)).sort((a, b) => a - b);
  const center = (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
  const format = new Intl.NumberFormat("en", { maximumFractionDigits: key === "cls" ? 3 : 1 });
  return format.format(center) + " (" + format.format(values[0]) + "–" + format.format(values.at(-1)) + ")";
}
let report = "# Phase 07.7 performance verification\n\n";
report += "Local Docker release builds on the same populated demo dataset. This is Chromium lab evidence. Field Core Web Vitals, INP and Lighthouse scores are unavailable. Blocking time sums the excess above 50 ms for observed long tasks from FCP to the end of the sample, which is 1.2 seconds after the load event. It is a lab responsiveness proxy.\n\n";
report += "- Baseline image `" + before.image + "`\n- Final image `" + after.image + "`\n- Chromium `" + before.browser + "`\n- Baseline finished " + before.time + "\n- Final finished " + after.time + "\n";
report += "- Cold means a fresh browser context. Warm reloads immediately in one of those contexts. App and database processes remain running.\n";
for (const { name, width, height, dpr, latency, Mbps, cpu } of before.profiles)
  report += "- " + name + " at " + width + "×" + height + ", DPR " + dpr + ", " + latency + " ms CDP latency, " + Mbps + " Mbps, " + cpu + "× CPU throttle.\n";
for (const profile of before.profiles) {
  for (const cache of ["cold", "warm"]) {
    report += "\n## " + profile.name + " " + cache + "\n\n";
    report += "Values are median (minimum–maximum). A warm row has one sample on each image.\n\n";
    report += "| Route | Build | " + labels.join(" | ") + " |\n";
    report += "| " + Array(2 + labels.length).fill("---").join(" | ") + " |\n";
    for (const route of [...new Set(before.samples.map(({path}) => path))]) {
      for (const [build, experiment] of [["Before", before], ["After", after]]) {
        const samples = experiment.samples.filter((sample) => sample.path === route &&
          sample.profile === profile.name && sample.cache === cache);
        if (samples.length !== (cache === "cold" ? 3 : 1) || samples.some(({ status }) => status !== 200))
          throw new Error("Missing comparable successful samples for " + route);
        report += "| `" + route + "` | " + build + " | " +
          keys.map((key) => summary(samples, key)).join(" | ") + " |\n";
      }
    }
  }
}
report += "\n[Baseline samples](../test-results/phase-07-7/before/demo.json) · [Final samples](../test-results/phase-07-7/after/demo.json)\n";
writeFileSync("docs/PHASE_07_7_PERFORMANCE.md", report);
