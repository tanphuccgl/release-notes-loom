(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ReleaseNotesCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DAY_MS = 24 * 60 * 60 * 1000;
  const MAX_RANGE_DAYS = 365;
  const MAX_ITEMS = 500;

  function parseDate(value, label) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
      throw new Error(`${label} must use YYYY-MM-DD.`);
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new Error(`${label} is not a valid date.`);
    }
    return date;
  }

  function validateRange(start, end, pro) {
    const from = parseDate(start, "Start date");
    const to = parseDate(end, "End date");
    if (from > to) throw new Error("Start date must not be after end date.");
    const days = Math.floor((to - from) / DAY_MS) + 1;
    if (days > MAX_RANGE_DAYS) throw new Error(`Date range cannot exceed ${MAX_RANGE_DAYS} days.`);
    if (!pro && ![7, 30].includes(days)) {
      throw new Error("Custom date ranges are a Pro feature. Free mode supports 7 or 30 days.");
    }
    return { start: from, end: to, days };
  }

  function wiqlString(value) {
    return `'${String(value).replace(/'/g, "''")}'`;
  }

  function splitFilter(value) {
    return String(value || "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
  }

  function buildWiql(options) {
    const { start, end, project, types = [], tag = "" } = options;
    parseDate(start, "Start date");
    parseDate(end, "End date");
    if (!project) throw new Error("Project name is required.");

    const clauses = [
      `[System.TeamProject] = ${wiqlString(project)}`,
      `[Microsoft.VSTS.Common.ClosedDate] >= ${wiqlString(`${start}T00:00:00.000Z`)}`,
      `[Microsoft.VSTS.Common.ClosedDate] <= ${wiqlString(`${end}T23:59:59.999Z`)}`
    ];
    const cleanedTypes = types.map((value) => String(value).trim()).filter(Boolean);
    if (cleanedTypes.length) {
      clauses.push(`[System.WorkItemType] IN (${cleanedTypes.map(wiqlString).join(", ")})`);
    }
    if (String(tag).trim()) clauses.push(`[System.Tags] CONTAINS ${wiqlString(String(tag).trim())}`);
    return [
      "SELECT [System.Id]",
      "FROM WorkItems",
      `WHERE ${clauses.join(" AND ")}`,
      "ORDER BY [Microsoft.VSTS.Common.ClosedDate] DESC"
    ].join(" ");
  }

  function identityName(value) {
    if (!value) return "Unassigned";
    if (typeof value === "string") return value;
    return value.displayName || value.uniqueName || "Unassigned";
  }

  function normalizeItem(raw, hostUri, project) {
    const fields = (raw && raw.fields) || {};
    const host = String(hostUri || "").replace(/\/$/, "");
    const projectPath = encodeURIComponent(project || "");
    return {
      id: Number(raw && raw.id) || 0,
      title: String(fields["System.Title"] || "Untitled work item"),
      type: String(fields["System.WorkItemType"] || "Work item"),
      state: String(fields["System.State"] || "Unknown"),
      assignedTo: identityName(fields["System.AssignedTo"]),
      closedDate: String(fields["Microsoft.VSTS.Common.ClosedDate"] || ""),
      tags: splitFilter(fields["System.Tags"] ? String(fields["System.Tags"]).replace(/;/g, ",") : ""),
      url: `${host}/${projectPath}/_workitems/edit/${Number(raw && raw.id) || 0}`
    };
  }

  function markdownText(value) {
    return String(value).replace(/([\\`*_{}[\]()<>#+.!|~-])/g, "\\$1").replace(/\r?\n/g, " ");
  }

  function renderMarkdown(items, options = {}) {
    const title = String(options.title || "Release notes").trim() || "Release notes";
    const lines = [`# ${markdownText(title)}`, "", `_${items.length} completed work item${items.length === 1 ? "" : "s"}._`, ""];
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.type)) groups.set(item.type, []);
      groups.get(item.type).push(item);
    }
    for (const type of [...groups.keys()].sort((a, b) => a.localeCompare(b))) {
      lines.push(`## ${markdownText(type)}`, "");
      for (const item of groups.get(type)) {
        const tags = item.tags.length ? ` — ${item.tags.map(markdownText).join(", ")}` : "";
        lines.push(`- [#${item.id}](${item.url}) ${markdownText(item.title)}${tags}`);
      }
      lines.push("");
    }
    if (!items.length) lines.push("No completed work items were found for this range.", "");
    return lines.join("\n").trimEnd() + "\n";
  }

  function safeCsvCell(value) {
    let text = String(value == null ? "" : value).replace(/\r?\n/g, " ");
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function renderCsv(items) {
    const rows = [["ID", "Type", "Title", "State", "Assigned To", "Closed Date", "Tags", "URL"]];
    for (const item of items) {
      rows.push([item.id, item.type, item.title, item.state, item.assignedTo, item.closedDate, item.tags.join("; "), item.url]);
    }
    return rows.map((row) => row.map(safeCsvCell).join(",")).join("\r\n") + "\r\n";
  }

  function chunk(values, size) {
    if (!Number.isInteger(size) || size < 1) throw new Error("Chunk size must be a positive integer.");
    const result = [];
    for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
    return result;
  }

  return {
    DAY_MS,
    MAX_ITEMS,
    MAX_RANGE_DAYS,
    buildWiql,
    chunk,
    normalizeItem,
    renderCsv,
    renderMarkdown,
    splitFilter,
    validateRange,
    wiqlString
  };
});
