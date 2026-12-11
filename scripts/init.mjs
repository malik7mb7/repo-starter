#!/usr/bin/env node
// init: turn a fresh copy of repo-starter into your own project in one command.
// Zero dependencies. Node.js 22+.

import { existsSync, readFileSync, writeFileSync, readdirSync, rmSync, rmdirSync, openSync, readSync, closeSync, statSync, realpathSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Template file (inside templates/) -> file it becomes in the project.
const TEMPLATE_FILES = {
  "README.md": "README.md",
  "LICENSE": "LICENSE",
  "CHANGELOG.md": "CHANGELOG.md",
  "issue-config.yml": ".github/ISSUE_TEMPLATE/config.yml",
};
// Starter-only files removed after init. templates/ is removed only if it is then empty.
const STARTER_FILES = ["scripts/init.mjs", "scripts/init.test.mjs"];
const SKIP_DIRS = new Set([".git", "node_modules"]);
const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,99}$/;
const GITHUB_USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const KEY_RE =/\{\{\s*([A-Z0-9_]+)\s*\}\}/g;

// Repositories cloned from the template still point to it. Its owner is not the new project's owner.
const TEMPLATE_REMOTE_RE = /[/:]malik7mb7\/repo-starter(?:\.git)?\/?$/i;

function git(args, cwd) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 }).trim();
  } catch {
    return "";
  }
}

/**
 * Author and GitHub user from the project's Git settings, when they are there:
 * `git config user.name` and the owner in `git remote get-url origin` (a GitHub address).
 */
export function detectFromGit(dir) {
  const found = {};
  const name = git(["config", "user.name"], dir);
  if (name) found.author = name;
  const url = git(["remote", "get-url", "origin"], dir);
  const m = url.match(/github\.com[/:]([A-Za-z0-9-]+)\/[^/]+?(?:\.git)?\/?$/i);
  if (m && !TEMPLATE_REMOTE_RE.test(url)) found.githubUser = m[1];
  return found;
}

/** Replace known {{KEYS}}. In JSON files, values are escaped so the JSON stays valid. */
export function render(text, values, { json = false } = {}) {
  return text.replace(KEY_RE, (m, key) => {
    if (!(key in values)) return m;
    return json ? JSON.stringify(values[key]).slice(1, -1) : values[key];
  });
}

const VALUE_OPTIONS = { "--name": "name", "--description": "description", "--author": "author", "--github-user": "githubUser", "--website": "website", "--year": "year", "--dir": "dir" };
const FLAG_OPTIONS = { "--dry-run": "dryRun", "--help": "help", "-h": "help" };

export function parseArgs(argv) {
  const opts = { dryRun: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let value;
    const eq = a.indexOf("=");
    if (a.startsWith("--") && eq !== -1) [a, value] = [a.slice(0, eq), a.slice(eq + 1)];
    if (FLAG_OPTIONS[a]) {
      if (value !== undefined) throw new Error(`${a} does not take a value`);
      opts[FLAG_OPTIONS[a]] = true;
    } else if (VALUE_OPTIONS[a]) {
      if (value === undefined) {
        value = argv[++i];
        if (value === undefined || VALUE_OPTIONS[value] || FLAG_OPTIONS[value]) throw new Error(`Missing value for ${a}`);
      }
      if (!value.trim()) throw new Error(`${a} must not be empty`);
      opts[VALUE_OPTIONS[a]] = value;
    } else throw new Error(`Unknown option: ${a}`);
  }
  if (opts.help) return opts;
  if (!opts.name) throw new Error("--name is required");
  if (!NAME_RE.test(opts.name)) throw new Error("--name must be lowercase letters, digits, dots, dashes or underscores (like my-tool)");
  if (!opts.description) throw new Error("--description is required");
  const d = opts.description.trim();
  if (/[\r\n]/.test(d) || d.length < 20 || d.length > 250) throw new Error("--description must be one line of 20 to 250 characters");
  opts.description = d;
  if (opts.year !== undefined && !/^\d{4}$/.test(opts.year)) throw new Error("--year must be four digits");
  if (opts.website !== undefined && !/^https?:\/\/[^\s()<>"]+$/.test(opts.website)) {
    throw new Error("--website must start with https:// or http:// and contain no spaces, parentheses, angle brackets or quotes");
  }
  if (opts.githubUser !== undefined && !GITHUB_USER_RE.test(opts.githubUser)) {
    throw new Error("--github-user must be a GitHub user or organization name: letters, digits and single dashes, up to 39 characters");
  }
  if (opts.author !== undefined) {
    opts.author = opts.author.trim();
    if (opts.author.length > 100 || /[\u0000-\u001f\u007f[\]<>]/.test(opts.author)) {
      throw new Error("--author must be one line of up to 100 characters, without square or angle brackets");
    }
  }
  return opts;
}

/**
 * The placeholder values. --author and --github-user come from the options, or else from Git
 * (see detectFromGit); without either they are an error, so nobody gets another person's name
 * in their LICENSE. --website is optional: without it the README ends with the author's name only.
 */
export function valuesFrom(opts, now = new Date(), detected = {}) {
  const author = opts.author ?? detected.author;
  const githubUser = opts.githubUser ?? detected.githubUser;
  if (!author) throw new Error("--author is required (Git has no user.name to use instead)");
  if (!githubUser) throw new Error("--github-user is required (the Git remote \"origin\" is not a GitHub repository of yours)");
  if (!GITHUB_USER_RE.test(githubUser)) throw new Error(`GitHub user from the Git remote is not valid: ${githubUser}`);
  const values = {
    REPO_NAME: opts.name,
    DESCRIPTION: opts.description,
    AUTHOR: author,
    GITHUB_USER: githubUser,
    YEAR: opts.year ?? String(now.getFullYear()),
  };
  if (opts.website) values.WEBSITE = opts.website;
  return values;
}

// Without a website, "Made by [author]({{WEBSITE}})" becomes "Made by author".
function dropMissingWebsite(text, values) {
  return values.WEBSITE ? text : text.replace(/\[\{\{\s*AUTHOR\s*\}\}\]\(\{\{\s*WEBSITE\s*\}\}\)/g, "{{AUTHOR}}");
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else if (entry.isFile()) yield join(dir, entry.name);
  }
}

/** A file is text when it is not too big and has no NUL byte in its first 8 KB. */
export function isText(file) {
  if (statSync(file).size > MAX_TEXT_BYTES) return false;
  const fd = openSync(file, "r");
  try {
    const buf = Buffer.alloc(8192);
    const n = readSync(fd, buf, 0, buf.length, 0);
    return !buf.subarray(0, n).includes(0);
  } finally {
    closeSync(fd);
  }
}

/** Work out every change without touching the disk. */
export function plan(root, values) {
  const writes = new Map();
  const templatesDir = join(root, "templates");
  const templatePaths = [];
  for (const [src, dest] of Object.entries(TEMPLATE_FILES)) {
    const path = join(templatesDir, src);
    if (!existsSync(path)) throw new Error(`Missing template: templates/${src}. Has init already run?`);
    templatePaths.push(path);
    writes.set(join(root, dest), render(dropMissingWebsite(readFileSync(path, "utf8"), values), values));
  }
  const removes = [...templatePaths, ...STARTER_FILES.map((p) => join(root, p)).filter((p) => existsSync(p))];
  const removing = new Set(removes);
  for (const file of walk(root)) {
    if (writes.has(file) || removing.has(file) || !isText(file)) continue;
    const before = readFileSync(file, "utf8");
    const after = render(dropMissingWebsite(before, values), values, { json: /\.json$/i.test(file) });
    if (after !== before) writes.set(file, after);
  }
  const pkgPath = join(root, "package.json");
  if (existsSync(pkgPath)) {
    const raw = writes.get(pkgPath) ?? readFileSync(pkgPath, "utf8");
    let pkg;
    try {
      pkg = JSON.parse(raw);
    } catch {
      throw new Error("package.json is not valid JSON. Fix it, then run init again.");
    }
    pkg.name = values.REPO_NAME;
    pkg.description = values.DESCRIPTION;
    pkg.version = "0.1.0";
    pkg.author = values.AUTHOR;
    pkg.homepage = `https://github.com/${values.GITHUB_USER}/${values.REPO_NAME}#readme`;
    pkg.repository = { type: "git", url: `git+https://github.com/${values.GITHUB_USER}/${values.REPO_NAME}.git` };
    if (pkg.scripts) delete pkg.scripts.init;
    writes.set(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  }
  return { writes, removes, templatesDir };
}

/** Files that still hold {{UPPERCASE}} names after the changes (names init does not know). */
function leftovers(root, writes, removes) {
  const removing = new Set(removes);
  const found = [];
  for (const file of walk(root)) {
    if (removing.has(file) || !isText(file)) continue;
    const text = writes.get(file) ?? readFileSync(file, "utf8");
    const keys = [...new Set([...text.matchAll(KEY_RE)].map((m) => m[1]))];
    if (keys.length) found.push(`${relative(root, file).replace(/\\/g, "/")}: ${keys.join(", ")}`);
  }
  return found;
}

const HELP = `Usage: node scripts/init.mjs --name my-tool --description "One sentence about it" [options]

Fills the {{PLACEHOLDERS}}, writes README.md, LICENSE, CHANGELOG.md and the issue
config from templates/, updates package.json, and removes the starter-only files.

Options:
  --name NAME            repository name, lowercase (required)
  --description TEXT     one line, 20 to 250 characters: what it does and for whom (required)
  --author NAME          name for LICENSE and README (default: git config user.name)
  --github-user USER     GitHub owner of the new repository (default: the owner in the
                         "origin" Git remote, unless it is still the template)
  --website URL          link for "Made by" in the README (default: no link)
  --year YYYY            default: this year
  --dir PATH             project folder to set up (default: this repository)
  --dry-run              show what would change, change nothing`;

export function main(argv = process.argv.slice(2), out = console, root = ROOT) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    out.error(`${err.message}\n\n${HELP}`);
    return 2;
  }
  if (opts.help) {
    out.log(HELP);
    return 0;
  }
  const target = opts.dir ? resolve(opts.dir) : root;
  const show = (p) => relative(target, p).replace(/\\/g, "/");
  let result;
  try {
    const values = valuesFrom(opts, new Date(), detectFromGit(target));
    result = plan(target, values);
  } catch (err) {
    out.error(err.message);
    return /required|not valid/.test(err.message) ? 2 : 1;
  }
  for (const file of result.writes.keys()) out.log(`${opts.dryRun ? "would write " : "write  "} ${show(file)}`);
  for (const p of result.removes) out.log(`${opts.dryRun ? "would remove" : "remove "} ${show(p)}`);
  const left = leftovers(target, result.writes, result.removes);
  if (left.length) {
    out.log(`\nNote: these files still contain names in double curly braces that init does not fill:`);
    for (const l of left) out.log(`  ${l}`);
  }
  if (opts.dryRun) return 0;
  try {
    for (const [file, content] of result.writes) writeFileSync(file, content);
    for (const p of result.removes) rmSync(p, { force: true });
    if (existsSync(result.templatesDir) && readdirSync(result.templatesDir).length === 0) rmdirSync(result.templatesDir);
  } catch (err) {
    out.error(`Stopped: ${err.code ?? ""} ${err.path ? show(err.path) : err.message}. Some files may already be changed. Fix the problem and run init again.`);
    return 1;
  }
  out.log(`\nDone. Next: edit README.md (remove every TODO), then run "npm test" and "npm run readme:check".`);
  return 0;
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) process.exitCode = main();
