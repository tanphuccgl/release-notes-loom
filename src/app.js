(function (root, factory) {
  const api = factory(root.ReleaseNotesCore, root.ReleaseNotesLicense);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ReleaseNotesLoomApp = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Core, LicenseApi) {
  "use strict";

  const FIELDS = [
    "System.Id", "System.Title", "System.WorkItemType", "System.State",
    "System.AssignedTo", "Microsoft.VSTS.Common.ClosedDate", "System.Tags"
  ];

  function isoDay(date) { return date.toISOString().slice(0, 10); }
  function presetRange(days) {
    const end = new Date();
    const start = new Date(end.getTime() - (days - 1) * Core.DAY_MS);
    return { start: isoDay(start), end: isoDay(end) };
  }
  function el(id) { return document.getElementById(id); }
  function setStatus(message, kind = "") {
    const target = el("status");
    target.textContent = message;
    target.dataset.kind = kind;
  }
  function download(name, text, type) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function start(SDK, deps = {}) {
    const fetchImpl = deps.fetch || fetch.bind(window);
    await SDK.init({ loaded: false, applyTheme: true });
    await SDK.ready();
    const webContext = SDK.getWebContext();
    const host = SDK.getHost();
    const project = webContext.project && (webContext.project.name || webContext.project.id);
    if (!project) throw new Error("Open Release Notes Loom inside an Azure DevOps project.");
    if (!host || !host.name) throw new Error("Azure DevOps organization context is unavailable.");

    const configResponse = await fetchImpl("../billing-config.json");
    if (!configResponse.ok) throw new Error("Billing configuration could not be loaded.");
    const config = await configResponse.json();
    const license = new LicenseApi.PolarLicense(config, localStorage, fetchImpl);
    let pro = await license.isPro();
    let items = [];

    function setPro(value) {
      pro = value;
      el("tierBadge").textContent = value ? "Pro active" : "Free core";
      el("tierBadge").dataset.pro = String(value);
      el("customFields").disabled = !value;
      el("exportCsv").disabled = !value;
      el("savePreset").disabled = !value;
      el("deactivate").hidden = !value;
    }

    async function api(path, options = {}) {
      const token = await SDK.getAccessToken();
      const response = await fetchImpl(path, {
        ...options,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) }
      });
      if (!response.ok) throw new Error(`Azure DevOps request failed (HTTP ${response.status}).`);
      return response.json();
    }

    async function generate() {
      try {
        setStatus("Reading completed work items…");
        el("generate").disabled = true;
        const startDate = el("startDate").value;
        const endDate = el("endDate").value;
        Core.validateRange(startDate, endDate, pro);
        const types = pro ? Core.splitFilter(el("types").value) : [];
        const tag = pro ? el("tag").value : "";
        const query = Core.buildWiql({ start: startDate, end: endDate, project, types, tag });
        const rootUrl = `https://dev.azure.com/${encodeURIComponent(host.name)}`;
        const projectUrl = `${rootUrl}/${encodeURIComponent(project)}`;
        const wiql = await api(`${projectUrl}/_apis/wit/wiql?api-version=7.0`, {
          method: "POST", body: JSON.stringify({ query })
        });
        const ids = (wiql.workItems || []).slice(0, Core.MAX_ITEMS).map((item) => item.id);
        const results = [];
        for (const group of Core.chunk(ids, 200)) {
          const params = new URLSearchParams({ ids: group.join(","), fields: FIELDS.join(","), "api-version": "7.0" });
          const page = await api(`${projectUrl}/_apis/wit/workitems?${params}`);
          results.push(...(page.value || []));
        }
        items = results.map((item) => Core.normalizeItem(item, rootUrl, project));
        el("markdown").value = Core.renderMarkdown(items, { title: el("title").value });
        el("count").textContent = String(items.length);
        setStatus(`${items.length} work item${items.length === 1 ? "" : "s"} converted.`, "success");
      } catch (error) {
        setStatus(error.message || String(error), "error");
      } finally {
        el("generate").disabled = false;
      }
    }

    function applyDays(days) {
      const range = presetRange(days);
      el("startDate").value = range.start;
      el("endDate").value = range.end;
      document.querySelectorAll("[data-days]").forEach((button) => button.dataset.active = String(Number(button.dataset.days) === days));
    }

    el("generate").addEventListener("click", generate);
    document.querySelectorAll("[data-days]").forEach((button) => button.addEventListener("click", () => applyDays(Number(button.dataset.days))));
    el("copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(el("markdown").value);
        setStatus("Markdown copied.", "success");
      } catch { setStatus("Clipboard access was blocked; select and copy the editor text.", "error"); }
    });
    el("downloadMd").addEventListener("click", () => download("release-notes.md", el("markdown").value, "text/markdown"));
    el("exportCsv").addEventListener("click", () => download("release-notes-audit.csv", Core.renderCsv(items), "text/csv"));
    el("upgrade").addEventListener("click", () => el("licenseDialog").showModal());
    el("closeDialog").addEventListener("click", () => el("licenseDialog").close());
    el("activate").addEventListener("click", async () => {
      if (!el("consent").checked) return setStatus("Confirm Polar license verification before activating.", "error");
      try {
        el("activate").disabled = true;
        await license.activate(el("licenseKey").value);
        setPro(true);
        el("licenseDialog").close();
        setStatus("Pro license activated.", "success");
      } catch (error) { setStatus(error.message || String(error), "error"); }
      finally { el("activate").disabled = false; }
    });
    el("deactivate").addEventListener("click", async () => {
      try { await license.deactivate(); setPro(false); setStatus("License deactivated on this browser.", "success"); }
      catch (error) { setStatus(error.message || String(error), "error"); }
    });
    el("savePreset").addEventListener("click", () => {
      const name = prompt("Preset name");
      if (!name) return;
      const presets = JSON.parse(localStorage.getItem("releaseNotesLoom.presets.v1") || "[]");
      const next = [...presets.filter((preset) => preset.name !== name), {
        name: name.slice(0, 40), title: el("title").value, types: el("types").value, tag: el("tag").value
      }].slice(-10);
      localStorage.setItem("releaseNotesLoom.presets.v1", JSON.stringify(next));
      setStatus(`Preset “${name.slice(0, 40)}” saved locally.`, "success");
    });
    document.querySelectorAll("[data-plan]").forEach((link) => {
      const plan = config.plans[link.dataset.plan];
      if (plan) link.href = plan.url;
    });

    el("projectName").textContent = project;
    applyDays(7);
    setPro(pro);
    setStatus("Ready. Work items stay in this page; no analytics are collected.");
    SDK.notifyLoadSucceeded();
    return { generate, license };
  }

  return { start, presetRange };
});

