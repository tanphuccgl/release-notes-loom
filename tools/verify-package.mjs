import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const vsix = new URL("../dist/release-notes-loom-1.0.0.vsix", import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL("../vss-extension.json", import.meta.url), "utf8"));
const billing = JSON.parse(fs.readFileSync(new URL("../billing-config.json", import.meta.url), "utf8"));
const privateStateFile = new URL("../.private/polar-state.json", import.meta.url);
const privateState = fs.existsSync(privateStateFile) ? JSON.parse(fs.readFileSync(privateStateFile, "utf8")) : null;

assert.deepEqual(manifest.galleryFlags, ["Paid"]);
assert.ok(manifest.tags.includes("__BYOLENFORCED"));
assert.equal("galleryproperties" in manifest, false, "Manifest must not declare trialDays");
assert.deepEqual(manifest.scopes, ["vso.work"]);
assert.equal(manifest.public, false);
assert.equal(manifest.licensing.overrides[0].id, manifest.contributions[0].id);
assert.equal(manifest.licensing.overrides[0].behavior, "AlwaysInclude");
assert.equal(manifest.publisher, "phuc-apps");
assert.match(manifest.links.support.uri, /^https:\/\/github\.com\/tanphuccgl\/release-notes-loom\/issues$/);
assert.match(manifest.links.privacypolicy.uri, /^https:\/\/github\.com\/tanphuccgl\/release-notes-loom\/blob\/main\/privacy\.md$/);
assert.match(manifest.links.license.uri, /^https:\/\/github\.com\/tanphuccgl\/release-notes-loom\/blob\/main\/eula\.md$/);

for (const [plan, cents] of [["week", 199], ["year", 999], ["lifetime", 1999]]) {
  assert.equal(billing.plans[plan].cents, cents);
  assert.match(billing.plans[plan].url, /^https:\/\/buy\.polar\.sh\//);
}
if (privateState) {
  assert.equal(billing.organizationId, privateState.organizationId);
  assert.equal(billing.benefitId, privateState.benefitId);
}

const archiveEntries = execFileSync("unzip", ["-Z1", vsix.pathname], { encoding: "utf8" }).trim().split("\n");
const required = [
  "extension.vsixmanifest", "extension.vsomanifest", "assets/icon.png",
  "assets/screenshot-main.png", "assets/screenshot-pro.png", "overview.md",
  "pricing.md", "privacy.md", "support.md", "eula.md", "src/index.html",
  "src/app.js", "src/core.js", "src/license.js", "lib/SDK.min.js", "lib/require.js",
  "billing-config.json"
];
for (const entry of required) assert.ok(archiveEntries.includes(entry), `Missing ${entry}`);
assert.equal(archiveEntries.some((entry) => /(^|\/)\.private|node_modules|(^|\/)test\//.test(entry)), false);

const vsixManifest = execFileSync("unzip", ["-p", vsix.pathname, "extension.vsixmanifest"], { encoding: "utf8" });
for (const expected of [
  "<GalleryFlags>Paid</GalleryFlags>", "__BYOLENFORCED",
  "Microsoft.VisualStudio.Services.Content.Details",
  "Microsoft.VisualStudio.Services.Content.Pricing",
  "Microsoft.VisualStudio.Services.Content.License",
  "Microsoft.VisualStudio.Services.Screenshots.1",
  "Microsoft.VisualStudio.Services.Links.Support",
  "Microsoft.VisualStudio.Services.Links.Privacypolicy",
  "Microsoft.VisualStudio.Services.Links.License"
]) assert.ok(vsixManifest.includes(expected), `VSIX manifest missing ${expected}`);

const textFiles = archiveEntries.filter((entry) => !entry.startsWith("[") && /\.(?:js|json|html|md|xml|vsomanifest|vsixmanifest)$/.test(entry));
let packageText = "";
for (const entry of textFiles) {
  packageText += execFileSync("unzip", ["-p", vsix.pathname, entry], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
}
if (privateState?.reviewerLicenseKey) {
  assert.equal(packageText.includes(privateState.reviewerLicenseKey), false, "Reviewer key leaked into VSIX");
}
assert.equal(packageText.includes("PENDING_POLAR_SETUP"), false);
assert.equal(packageText.includes("trialDays"), false);
assert.equal(packageText.includes(".polar_token"), false);

const bytes = fs.readFileSync(vsix);
console.log(JSON.stringify({
  verified: true,
  file: vsix.pathname,
  bytes: bytes.length,
  sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
  files: archiveEntries.length,
  scope: manifest.scopes,
  paidByol: true,
  trialDeclared: false,
  secretsBundled: false
}, null, 2));
