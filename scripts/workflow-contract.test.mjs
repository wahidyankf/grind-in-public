import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { load } from "js-yaml";

// What the workflows rely on. Only main-test.yml, the scheduled workflow, installs the browser and runs the end-to-end
// suites: no pull request does, since its quick e2e jobs only typecheck and lint those packages. Each backend's
// pull-request integration job starts its Postgres with `docker compose -f compose.<name>.yaml up -d --wait`, so a
// healthcheck race there is one of timing; this test pins the form of the probe.

const root = path.resolve(import.meta.dirname, "..");
const workflows = path.join(root, ".github/workflows");

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>} whether the value is a YAML mapping
 */
function isMapping(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {string} file
 * @param {string} key
 * @returns {Record<string, unknown>[]} each mapping under the named top-level key of a YAML file
 */
function mappingsUnder(file, key) {
  const document = load(readFileSync(file, "utf8"));
  assert.ok(isMapping(document), file);
  const section = document[key];
  assert.ok(isMapping(section), file);
  return Object.values(section).filter((value) => isMapping(value));
}

/**
 * @returns {{ command: string, cwd: string }[]} each `pnpm ... exec <binary>` call a workflow runs, cut after the binary
 */
function pnpmExecCalls() {
  return readdirSync(workflows)
    .flatMap((name) => mappingsUnder(path.join(workflows, name), "jobs"))
    .flatMap((job) => (Array.isArray(job.steps) ? job.steps.filter((step) => isMapping(step)) : []))
    .flatMap((step) => {
      const script = typeof step.run === "string" ? step.run : "";
      const directory = step["working-directory"];
      const cwd = path.join(root, typeof directory === "string" ? directory : ".");
      return [...script.matchAll(/^\s*(?<command>pnpm\b.*?\bexec (?:-- )?[\w@./-]+)/gmu)].map((match) => ({
        command: match.groups?.command ?? "",
        cwd,
      }));
    });
}

await test("every binary a workflow runs through pnpm exec resolves where the step runs it", () => {
  const calls = pnpmExecCalls();
  assert.ok(calls.length > 0, "no pnpm exec call was found in the workflows");
  for (const { command, cwd } of calls) {
    // A binary is linked only into the package that declares it. A filter that matches nothing prints nothing.
    const result = spawnSync("bash", ["-c", `${command} --version`], { cwd, encoding: "utf8" });
    assert.equal(result.status, 0, `${command}: ${result.stdout}${result.stderr}`);
    assert.match(result.stdout, /\d+\.\d+\.\d+/u, command);
  }
});

/**
 * @param {string} file
 * @returns {[string, Record<string, unknown>][]} each service of a compose file, with its name
 */
function servicesUnder(file) {
  const document = load(readFileSync(file, "utf8"));
  assert.ok(isMapping(document), file);
  assert.ok(isMapping(document.services), file);
  return Object.entries(document.services).map(([name, service]) => {
    assert.ok(isMapping(service), `${file}: service ${name}`);
    return [name, service];
  });
}

/**
 * @param {Record<string, unknown>} service
 * @returns {boolean} whether the compose service runs a Postgres image, with or without a registry prefix
 */
function isPostgresService(service) {
  return typeof service.image === "string" && /^(?:[^/\s]+\/)*postgres(?::|@|$)/u.test(service.image);
}

// Compose services that hold no database, each as `<compose file>:<service>`. Empty today: a service that is neither
// Postgres nor listed here fails, so a new service is examined before it can pass.
/** @type {Set<string>} */
const NON_DATABASE_SERVICES = new Set();

await test("each local database reports healthy only once it accepts TCP connections", () => {
  const files = readdirSync(root).filter((name) => /^compose\..+\.ya?ml$/u.test(name));
  assert.ok(files.length > 0, "no compose file was found");
  let databases = 0;
  for (const name of files) {
    for (const [serviceName, service] of servicesUnder(path.join(root, name))) {
      const where = `${name}: service ${serviceName}`;
      if (!isPostgresService(service)) {
        const allowed = NON_DATABASE_SERVICES.has(`${name}:${serviceName}`);
        assert.ok(allowed, `${where} is neither Postgres nor non-database`);
        continue;
      }
      databases += 1;
      const check = isMapping(service.healthcheck) ? service.healthcheck.test : undefined;
      // On its first start the image runs a temporary server on the Unix socket alone, which a socket probe accepts.
      assert.match(Array.isArray(check) ? check.join(" ") : "", /\bpg_isready -h 127\.0\.0\.1 /u, where);
    }
  }
  assert.ok(databases > 0, "no Postgres service was found in the compose files");
});
