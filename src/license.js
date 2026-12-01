(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ReleaseNotesLicense = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CACHE_MS = 12 * 60 * 60 * 1000;
  const STORAGE_KEY = "releaseNotesLoom.license.v1";

  class PolarLicense {
    constructor(config, storage, fetchImpl) {
      this.config = config;
      this.storage = storage;
      this.fetch = fetchImpl;
    }

    state() {
      try {
        return JSON.parse(this.storage.getItem(STORAGE_KEY) || "null") || {};
      } catch {
        return {};
      }
    }

    save(value) {
      if (value) this.storage.setItem(STORAGE_KEY, JSON.stringify(value));
      else this.storage.removeItem(STORAGE_KEY);
    }

    async request(action, body) {
      const response = await this.fetch(`https://api.polar.sh/v1/customer-portal/license-keys/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organization_id: this.config.organizationId, ...body }),
        signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(12000) : undefined
      });
      if (!response.ok) throw new Error(`Polar licensing request failed (HTTP ${response.status}).`);
      return response.status === 204 ? null : response.json();
    }

    check(data) {
      if (!data || data.status !== "granted" || data.organization_id !== this.config.organizationId ||
          data.benefit_id !== this.config.benefitId ||
          (data.expires_at && Date.parse(data.expires_at) <= Date.now())) {
        throw new Error("This license is expired, revoked, or belongs to another product.");
      }
      return data;
    }

    validate(key, activationId) {
      return this.request("validate", {
        key,
        benefit_id: this.config.benefitId,
        ...(activationId ? { activation_id: activationId } : {})
      }).then((data) => this.check(data));
    }

    async activate(key) {
      const cleanKey = String(key || "").trim();
      if (cleanKey.length < 6) throw new Error("Enter a license key.");
      const previous = this.state();
      if (previous.key && previous.key !== cleanKey && previous.activationId) {
        throw new Error("Deactivate the current license before activating a different key.");
      }
      await this.validate(cleanKey);
      let installation = previous.installation;
      if (!installation) installation = crypto.randomUUID();
      let activationId = previous.key === cleanKey ? previous.activationId : null;
      if (!activationId) {
        const activated = await this.request("activate", {
          key: cleanKey,
          label: `Release Notes Loom ${installation}`
        });
        activationId = activated.id;
      }
      try {
        const result = await this.validate(cleanKey, activationId);
        this.save({
          key: cleanKey,
          activationId,
          installation,
          verifiedAt: Date.now(),
          expiresAt: result.expires_at || null
        });
      } catch (error) {
        if (!previous.activationId) {
          try { await this.request("deactivate", { key: cleanKey, activation_id: activationId }); } catch {}
        }
        throw error;
      }
      return true;
    }

    async isPro() {
      const state = this.state();
      if (!state.key || !state.activationId) return false;
      const age = Date.now() - Number(state.verifiedAt || 0);
      if (age >= 0 && age < CACHE_MS && (!state.expiresAt || Date.parse(state.expiresAt) > Date.now())) return true;
      try {
        const result = await this.validate(state.key, state.activationId);
        this.save({ ...state, verifiedAt: Date.now(), expiresAt: result.expires_at || null });
        return true;
      } catch {
        this.save({ ...state, verifiedAt: 0 });
        return false;
      }
    }

    async deactivate() {
      const state = this.state();
      if (state.key && state.activationId) {
        await this.request("deactivate", { key: state.key, activation_id: state.activationId });
      }
      this.save(null);
    }
  }

  return { CACHE_MS, PolarLicense, STORAGE_KEY };
});

