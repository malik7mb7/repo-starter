import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { render, parseArgs, valuesFrom, detectFromGit, main } from "./init.mjs";

const DESC = "Checks the links in a folder of Markdown files.";
const WHO = ["--author", "malik7mb7", "--github-user", "malik7mb7"];

function fixture({ extraTemplate = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "repo-starter-"));
  for (const d of ["templates", "scripts", ".github/ISSUE_TEMPLATE"]) mkdirSync(join(root, d), { recursive: true });
  writeFileSync(join(root, "templates", "README.md"), "# {{REPO_NAME}}\n\n{{DESCRIPTION}}\n\nMade by [{{AUTHOR}}]({{WEBSITE}}).\n");
  writeFileSync(join(root, "templates", "LICENSE"), "Copyright (c) {{YEAR}} {{AUTHOR}}\n");
  writeFileSync(join(root, "templates", "CHANGELOG.md"), "# Changelog for {{REPO_NAME}}\n");
  writeFileSync(join(root, "templates", "issue-config.yml"), "url: https://github.com/{{GITHUB_USER}}/{{REPO_NAME}}/security/advisories/new\n");
  if (extraTemplate) writeFileSync(join(root, "templates", "page.html"), "<p>keep me</p>\n");
  writeFileSync(join(root, "README.md"), "# repo-starter\n");
  writeFileSync(join(root, "scripts", "init.mjs"), "// starter only\n");
  writeFileSync(join(root, "scripts", "keep.py"), "# keep {{REPO_NAME}}\n");
  writeFileSync(join(root, "Dockerfile"), "LABEL name={{REPO_NAME}}\n");
  writeFileSync(join(root, ".github", "FUNDING.yml"), "# github: [{{GITHUB_USER}}]\n");
  writeFileSync(join(root, "image.png"), Buffer.from([0x89, 0x50, 0x00, 0x7b, 0x7b]));
  writeFileSync(join(root, "unknown.txt"), "{{SOMETHING_ELSE}}\n");
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "repo-starter", version: "9.9.9", keywords: ["{{DESCRIPTION}}"], scripts: { init: "x", test: "node --test" } }));
  return root;
}

const quiet = { log() {}, error() {} };
const capture = () => {
  const lines = [];
  return { lines, out: { log: (s) => lines.push(s), error: (s) => lines.push(s) } };
};

test("render replaces known keys, keeps unknown ones, and escapes JSON", () => {
  assert.equal(render("{{A}} {{ B }} {{C}} ${{ matrix.os }}", { A: "1", B: "2" }), "1 2 {{C}} ${{ matrix.os }}");
  assert.equal(render('"{{A}}"', { A: 'say "hi"\\' }, { json: true }), '"say \\"hi\\"\\\\"');
});

test("parseArgs validates input", () => {
  assert.throws(() => parseArgs([]), /--name is required/);
  assert.throws(() => parseArgs(["--name", "My Tool", "--description", DESC]), /lowercase/);
  assert.throws(() => parseArgs(["--name", "ok"]), /--description is required/);
  assert.throws(() => parseArgs(["--name", "ok", "--description", "Too short."]), /20 to 250/);
  assert.throws(() => parseArgs(["--name", "ok", "--description", "Line one is long enough\nline two"]), /one line/);
  assert.throws(() => parseArgs(["--name", "ok", "--description", DESC, "--year", "26"]), /four digits/);
  assert.throws(() => parseArgs(["--name", "ok", "--description", DESC, "--website", "malik7mb7.com"]), /https:\/\//);
  assert.throws(() => parseArgs(["--name"]), /Missing value/);
  assert.throws(() => parseArgs(["--name", "--dry-run"]), /Missing value/);
  assert.throws(() => parseArgs(["--dry-run=false"]), /does not take a value/);
  assert.throws(() => parseArgs(["--bogus"]), /Unknown option/);
  const o = parseArgs(["--name=ok", "--description", "--fast link checker for Markdown files", "--dry-run"]);
  assert.equal(o.name, "ok");
  assert.equal(o.description, "--fast link checker for Markdown files");
  assert.equal(o.dryRun, true);
});

test("parseArgs rejects empty values and odd characters that would break links and files", () => {
  const base = ["--name", "ok", "--description", DESC];
  for (const opt of ["--author", "--github-user", "--website", "--year", "--dir"]) {
    assert.throws(() => parseArgs([...base, opt, ""]), /must not be empty/, opt);
    assert.throws(() => parseArgs([...base, `${opt}=  `]), /must not be empty/, opt);
  }
  for (const user of ["a/../b", "a b", "-ab", "ab-", "a--b", "a".repeat(40), "user?x=1"]) {
    assert.throws(() => parseArgs([...base, "--github-user", user]), /--github-user must be/, user);
  }
  assert.equal(parseArgs([...base, "--github-user", "My-Org2"]).githubUser, "My-Org2");
  assert.equal(parseArgs([...base, "--github-user", "a".repeat(39)]).githubUser, "a".repeat(39));
  for (const author of ["Jane\nDoe", "Jane [x]", "<b>Jane</b>", "x".repeat(101)]) {
    assert.throws(() => parseArgs([...base, "--author", author]), /--author must be/, JSON.stringify(author));
  }
  assert.equal(parseArgs([...base, "--author", "  Jane Doe-Smith  "]).author, "Jane Doe-Smith");
  for (const site of ["https://x.com/a)b", "https://x.com/<script>", 'https://x.com/"a']) {
    assert.throws(() => parseArgs([...base, "--website", site]), /--website must/, site);
  }
  assert.equal(parseArgs([...base, "--website", "https://example.com/en/?a=1#top"]).website, "https://example.com/en/?a=1#top");
});

test("valuesFrom uses the options, then Git, and never a built-in name", () => {
  const v = valuesFrom({ name: "a", description: "b", author: "A", githubUser: "u" }, new Date("2030-05-01"));
  assert.deepEqual(v, { REPO_NAME: "a", DESCRIPTION: "b", AUTHOR: "A", GITHUB_USER: "u", YEAR: "2030" });
  const g = valuesFrom({ name: "a", description: "b", website: "https://example.com/" }, new Date("2030-05-01"), { author: "Git Name", githubUser: "gituser" });
  assert.equal(g.AUTHOR, "Git Name");
  assert.equal(g.GITHUB_USER, "gituser");
  assert.equal(g.WEBSITE, "https://example.com/");
  assert.throws(() => valuesFrom({ name: "a", description: "b", githubUser: "u" }), /--author is required/);
  assert.throws(() => valuesFrom({ name: "a", description: "b", author: "A" }), /--github-user is required/);
});

test("detectFromGit reads user.name and the origin owner, but not the template's own remote", () => {
  const dir = mkdtempSync(join(tmpdir(), "repo-starter-git-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  try {
    git("init", "-q");
    git("config", "user.name", "Sam Example");
    git("remote", "add", "origin", "https://github.com/sam-example/my-tool.git");
    assert.deepEqual(detectFromGit(dir), { author: "Sam Example", githubUser: "sam-example" });
    git("remote", "set-url", "origin", "git@github.com:malik7mb7/repo-starter.git");
    assert.equal(detectFromGit(dir).githubUser, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("without --author or a Git name, init stops with exit 2 and writes nothing", () => {
  const root = fixture();
  const saved = { g: process.env.GIT_CONFIG_GLOBAL, s: process.env.GIT_CONFIG_NOSYSTEM };
  process.env.GIT_CONFIG_GLOBAL = join(root, "no-such-gitconfig");
  process.env.GIT_CONFIG_NOSYSTEM = "1";
  const { lines, out } = capture();
  try {
    assert.equal(main(["--name", "my-tool", "--description", DESC, "--github-user", "u"], out, root), 2);
    assert.match(lines.join("\n"), /--author is required/);
    assert.ok(existsSync(join(root, "templates", "README.md")));
  } finally {
    for (const [k, v] of [["GIT_CONFIG_GLOBAL", saved.g], ["GIT_CONFIG_NOSYSTEM", saved.s]]) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(root, { recursive: true, force: true });
  }
});

test("without --website the README names the author without a link", () => {
  const root = fixture();
  try {
    assert.equal(main(["--name", "my-tool", "--description", DESC, "--author", "Sam", "--github-user", "sam"], quiet, root), 0);
    assert.match(readFileSync(join(root, "README.md"), "utf8"), /^Made by Sam\.$/m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("dry run changes nothing", () => {
  const root = fixture();
  try {
    assert.equal(main([...WHO, "--name", "my-tool", "--description", DESC, "--dry-run"], quiet, root), 0);
    assert.equal(readFileSync(join(root, "README.md"), "utf8"), "# repo-starter\n");
    assert.ok(existsSync(join(root, "templates", "README.md")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("init renders templates, fills text files of any type, updates package.json and removes starter files", () => {
  const root = fixture();
  const { lines, out } = capture();
  try {
    assert.equal(main([...WHO, "--name", "my-tool", "--description", DESC, "--year", "2027"], out, root), 0);
    const read = (p) => readFileSync(join(root, p), "utf8");
    assert.equal(read("README.md"), `# my-tool\n\n${DESC}\n\nMade by malik7mb7.\n`);
    assert.equal(read("LICENSE"), "Copyright (c) 2027 malik7mb7\n");
    assert.equal(read("CHANGELOG.md"), "# Changelog for my-tool\n");
    assert.equal(read(".github/ISSUE_TEMPLATE/config.yml"), "url: https://github.com/malik7mb7/my-tool/security/advisories/new\n");
    assert.equal(read("scripts/keep.py"), "# keep my-tool\n");
    assert.equal(read("Dockerfile"), "LABEL name=my-tool\n");
    assert.equal(read(".github/FUNDING.yml"), "# github: [malik7mb7]\n");
    assert.deepEqual([...readFileSync(join(root, "image.png"))], [0x89, 0x50, 0x00, 0x7b, 0x7b], "binary files are not touched");
    const pkg = JSON.parse(read("package.json"));
    assert.equal(pkg.name, "my-tool");
    assert.equal(pkg.version, "0.1.0");
    assert.equal(pkg.description, DESC);
    assert.deepEqual(pkg.keywords, [DESC]);
    assert.equal(pkg.scripts.init, undefined);
    assert.equal(pkg.scripts.test, "node --test");
    assert.ok(!existsSync(join(root, "templates")));
    assert.ok(!existsSync(join(root, "scripts", "init.mjs")));
    assert.ok(lines.some((l) => l.includes("unknown.txt: SOMETHING_ELSE")), "warns about unknown placeholders");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a description with quotes keeps package.json valid", () => {
  const root = fixture();
  try {
    assert.equal(main([...WHO, "--name", "q", "--description", 'The "fast" checker for Markdown links'], quiet, root), 0);
    assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).keywords[0], 'The "fast" checker for Markdown links');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("other files in templates/ are kept", () => {
  const root = fixture({ extraTemplate: true });
  try {
    assert.equal(main([...WHO, "--name", "a", "--description", DESC], quiet, root), 0);
    assert.ok(existsSync(join(root, "templates", "page.html")));
    assert.ok(!existsSync(join(root, "templates", "README.md")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("running init twice fails clearly", () => {
  const root = fixture();
  const { lines, out } = capture();
  try {
    assert.equal(main([...WHO, "--name", "a", "--description", DESC], quiet, root), 0);
    assert.equal(main([...WHO, "--name", "a", "--description", DESC], out, root), 1);
    assert.match(lines[0], /Has init already run/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
