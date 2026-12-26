import { bindings, defineConfig, triggers } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .dev.vars.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

// Preview branch reviewed: preview bindings mirror the old [previews] overrides,
// and inherit the top-level triggers, observability, and version metadata.
export default defineConfig((ctx) => {
  if (ctx.isPreview) {
    return {
      worker: {
        name: "chadfernandez-me",
        compatibilityDate: "2026-11-13",
        compatibilityFlags: ["nodejs_compat"],
        entrypoint: "./src/worker.ts",
        observability: {
          enabled: true,
          headSamplingRate: 1,
          redactQueryString: true,
          logs: {
            enabled: true,
            headSamplingRate: 0.01,
            invocationLogs: true,
            persist: true,
          },
          traces: {
            enabled: true,
            headSamplingRate: 0.01,
            persist: true,
          },
          issues: {
            enabled: true,
          },
        },
        triggers: [
          triggers.scheduled({
            schedule: "* * * * *",
          }),
        ],
        env: {
          DB: bindings.d1({
            name: "chadfernandez-me-db-preview",
            id: "7f0b4355-568e-4200-abf1-0efda5bcc5ad",
          }),
          SESSION: bindings.kv({
            id: "e49ac215b80e4225a86fb9552ffe2e38",
          }),
          MEDIA: bindings.r2({
            name: "chadfernandez-me-media-preview",
          }),
          CF_VERSION_METADATA: bindings.versionMetadata(),
        },
      },
    };
  }
  return {
    worker: {
      name: "chadfernandez-me",
      compatibilityDate: "2026-11-13",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "./src/worker.ts",
      observability: {
        enabled: true,
        headSamplingRate: 1,
        redactQueryString: true,
        logs: {
          enabled: true,
          headSamplingRate: 0.01,
          invocationLogs: true,
          persist: true,
        },
        traces: {
          enabled: true,
          headSamplingRate: 0.01,
          persist: true,
        },
        issues: {
          enabled: true,
        },
      },
      triggers: [
        triggers.scheduled({
          schedule: "* * * * *",
        }),
      ],
      env: {
        DB: bindings.d1({
          name: "chadfernandez-me-db",
          id: "de3d94bd-bf8c-44b6-992f-c8db9852221b",
        }),
        SESSION: bindings.kv({
          id: "2daec1811573448f9dfa442c1398bb44",
        }),
        MEDIA: bindings.r2({
          name: "chadfernandez-me-media",
        }),
        CF_VERSION_METADATA: bindings.versionMetadata(),
      },
    },
  };
});
