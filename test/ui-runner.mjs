import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };
const sdkMock = `define([],function(){return{
  init:async function(){},ready:async function(){},notifyLoadSucceeded:function(){window.__loaded=true},notifyLoadFailed:function(e){window.__loadError=e},
  getWebContext:function(){return{project:{name:"Release Project"}}},getHost:function(){return{name:"levi",isHosted:true}},getAccessToken:async function(){return"fixture-token"}
}});`;

const server = http.createServer((request, reply) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/lib/SDK.min.js") {
    reply.writeHead(200, { "Content-Type": "text/javascript" }); return reply.end(sdkMock);
  }
  const relative = url.pathname === "/" ? "src/index.html" : decodeURIComponent(url.pathname.slice(1));
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    reply.writeHead(404); return reply.end("not found");
  }
  reply.writeHead(200, { "Content-Type": types[path.extname(target)] || "application/octet-stream" });
  fs.createReadStream(target).pipe(reply);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(`console: ${message.text()}`);
  });
  await page.route("https://dev.azure.com/**", async (route) => {
    const url = route.request().url();
    assert.match(url, /^https:\/\/dev\.azure\.com\/levi\/Release%20Project\/_apis\/wit\//);
    assert.equal(route.request().headers().authorization, "Bearer fixture-token");
    if (url.includes("/_apis/wit/wiql")) {
      assert.equal(route.request().method(), "POST");
      assert.match(route.request().postData(), /ClosedDate/);
      return route.fulfill({ json: { workItems: [{ id: 42 }, { id: 77 }] } });
    }
    if (url.includes("/_apis/wit/workitems")) {
      return route.fulfill({ json: { value: [
        { id: 42, fields: { "System.Title": "Stabilize checkout", "System.WorkItemType": "Bug", "System.State": "Done", "System.AssignedTo": { displayName: "Ada" }, "Microsoft.VSTS.Common.ClosedDate": "2026-12-01T10:00:00Z", "System.Tags": "payments; release" } },
        { id: 77, fields: { "System.Title": "Add delivery timeline", "System.WorkItemType": "Feature", "System.State": "Closed", "System.AssignedTo": { displayName: "Minh" }, "Microsoft.VSTS.Common.ClosedDate": "2026-11-30T09:00:00Z", "System.Tags": "customer" } }
      ] } });
    }
    return route.abort();
  });
  await page.goto(`http://127.0.0.1:${port}/src/index.html`);
  try {
    await page.waitForFunction(() => window.__loaded === true, null, { timeout: 10000 });
  } catch (error) {
    throw new Error(`${error.message}\nStatus: ${await page.locator("#status").textContent()}\nBrowser errors: ${browserErrors.join(" | ")}`);
  }
  assert.match(await page.locator("#status").textContent(), /Ready/);
  assert.equal(await page.locator("#customFields").evaluate((node) => node.disabled), true);
  assert.equal(await page.locator("#exportCsv").isDisabled(), true);
  await page.locator("#generate").click();
  await page.waitForFunction(() => document.querySelector("#count").textContent === "2");
  const markdown = await page.locator("#markdown").inputValue();
  assert.match(markdown, /Stabilize checkout/);
  assert.match(markdown, /Add delivery timeline/);
  await page.screenshot({ path: path.join(root, "assets", "screenshot-main.png") });
  await page.locator("#upgrade").click();
  assert.match(await page.locator("#licenseDialog").textContent(), /there is no free trial/i);
  assert.match(await page.locator("#licenseDialog").textContent(), /\$1\.99/);
  await page.screenshot({ path: path.join(root, "assets", "screenshot-pro.png") });
  await page.locator("#activate").click();
  assert.match(await page.locator("#status").textContent(), /Confirm Polar/);
  console.log("UI integration: PASS — free generation, two REST fixtures, Pro gate, no-trial disclosure, consent gate, screenshots");
} finally {
  await browser.close();
  server.close();
}
