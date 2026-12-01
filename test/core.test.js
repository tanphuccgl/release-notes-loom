"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Core = require("../src/core.js");

test("validates free ranges and Pro maximum", () => {
  assert.equal(Core.validateRange("2026-11-26", "2026-12-02", false).days, 7);
  assert.equal(Core.validateRange("2026-11-03", "2026-12-02", false).days, 30);
  assert.throws(() => Core.validateRange("2026-12-01", "2026-12-02", false), /Pro feature/);
  assert.throws(() => Core.validateRange("2026-12-03", "2026-12-02", true), /after end/);
  assert.throws(() => Core.validateRange("2025-01-01", "2026-12-02", true), /365/);
  assert.throws(() => Core.validateRange("2026-02-30", "2026-03-01", true), /valid date/);
});

test("builds escaped, project-scoped read query", () => {
  const query = Core.buildWiql({
    project: "Levi's Project",
    start: "2026-11-01",
    end: "2026-12-02",
    types: ["Bug", "User Story' OR 1=1"],
    tag: "ship'it"
  });
  assert.match(query, /\[System\.TeamProject\] = 'Levi''s Project'/);
  assert.match(query, /IN \('Bug', 'User Story'' OR 1=1'\)/);
  assert.match(query, /CONTAINS 'ship''it'/);
  assert.match(query, /ClosedDate.*2026-12-02T23:59:59\.999Z/);
});

test("normalizes fields and renders editable Markdown", () => {
  const item = Core.normalizeItem({ id: 42, fields: {
    "System.Title": "Fix [checkout] *flow*",
    "System.WorkItemType": "Bug",
    "System.State": "Done",
    "System.AssignedTo": { displayName: "Ada" },
    "Microsoft.VSTS.Common.ClosedDate": "2026-12-01T10:00:00Z",
    "System.Tags": "Payments; Release"
  } }, "https://dev.azure.com/levi/", "Project One");
  const markdown = Core.renderMarkdown([item], { title: "December 1.0" });
  assert.equal(item.url, "https://dev.azure.com/levi/Project%20One/_workitems/edit/42");
  assert.deepEqual(item.tags, ["Payments", "Release"]);
  assert.match(markdown, /# December 1\\\.0/);
  assert.ok(markdown.includes("Fix \\[checkout\\] \\*flow\\*"));
  assert.match(markdown, /#42/);
});

test("CSV quotes fields and neutralizes spreadsheet formulas", () => {
  const csv = Core.renderCsv([{
    id: 7, type: "Bug", title: "=HYPERLINK(\"bad\")", state: "Done",
    assignedTo: "+cmd", closedDate: "2026-12-01", tags: ["a,b"], url: "https://safe"
  }]);
  assert.match(csv, /"'=HYPERLINK\(""bad""\)"/);
  assert.match(csv, /"'\+cmd"/);
  assert.match(csv, /"a,b"/);
});

test("chunks IDs for Azure DevOps work item batch limits", () => {
  const values = Array.from({ length: 401 }, (_, index) => index + 1);
  assert.deepEqual(Core.chunk(values, 200).map((group) => group.length), [200, 200, 1]);
  assert.throws(() => Core.chunk(values, 0), /positive integer/);
});

