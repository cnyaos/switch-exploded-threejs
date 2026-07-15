import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, "..");
const specPath = resolve(here, "object-sculpt-spec.json");
const spec = JSON.parse(readFileSync(specPath, "utf8"));

for (const material of spec.materials) {
  if (material.referencePbr?.usable) continue;
  const reportPath = resolve(project, "public/generated/pbr", material.id, "report.json");
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  if (!report.ok || report.confidence < 0.7) throw new Error(`PBR confidence gate failed for ${material.id}`);
  material.referencePbr = {
    version: "1.0",
    sourceImage: report.sourceImage,
    extractor: "extract_reference_pbr.py",
    method: "multi-view reference pixel evidence with de-lighting estimate; not photogrammetry",
    usable: true,
    verdict: report.verdict,
    confidence: report.confidence,
    estimatedFidelity: report.estimatedFidelity,
    targetThreshold: report.targetThreshold,
    hardLimit: report.limitation,
    maps: report.maps,
    diagnostics: report.diagnostics,
    warnings: report.warnings
  };
}

writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
