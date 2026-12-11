# repo-starter

A GitHub template for new open-source projects, with a one-command setup script and a README checker.

## Why

A new project needs more than code. It needs a license, a README, contribution rules, issue forms and a CI workflow. This template gives you all of these on day one, so you can start on the code.

It also includes two small tools:

- `scripts/init.mjs` turns a copy of this template into your own project with one command.
- `scripts/readme-check.mjs` scores a README from 0 to 100 and tells you exactly what to fix.

Both tools need only Node.js 22 or newer. They have no dependencies, so there is nothing to install.

## Quick start

1. Create your repository. Open this repository on GitHub and click **Use this template**. Or clone it:

   ```bash
   git clone https://github.com/malik7mb7/repo-starter.git my-tool
   cd my-tool
   ```

2. Run the setup script with your project name, a one-sentence description, your name and your GitHub user:

   ```bash
   node scripts/init.mjs --name my-tool --description "Checks the links in a folder of Markdown files." --author "Your Name" --github-user your-user --website https://example.com/
   ```

   `--author` and `--github-user` can be left out when Git already knows them (`git config user.name` and a GitHub `origin` remote of your own). `--website` is optional.

3. Edit `README.md`. The new README has `TODO` lines on purpose, and the check fails until you replace all of them. Then run the checks:

   ```bash
   npm test
   npm run readme:check
   ```

If you clone the repository, the new folder still points to the template on GitHub. Change the remote to your own repository before you push.

## Usage

### Set up a new project: `init.mjs`

```bash
node scripts/init.mjs --name NAME --description "TEXT" [options]
```

You can also run it with `npm run init -- --name NAME --description "TEXT"`.

| Option | Required | Default | Description |
|---|---|---|---|
| `--name NAME` | Yes | | Repository name. Use lowercase letters, digits, dots, dashes or underscores, for example `my-tool`. |
| `--description TEXT` | Yes | | One line of 20 to 250 characters: what the project does and for whom. |
| `--author NAME` | Yes, unless Git has `user.name` | `git config user.name` | Name used in the LICENSE file and in `package.json`. One line of up to 100 characters, without square or angle brackets. |
| `--github-user USER` | Yes, unless the `origin` remote is your GitHub repository | Owner in `git remote get-url origin` (not when it still points to this template) | GitHub user or organization that owns the repository. Letters, digits and single dashes, up to 39 characters. |
| `--website URL` | No | None: the README ends with your name without a link | Website linked at the end of the README. Must start with `http://` or `https://`, with no spaces, parentheses, angle brackets or quotes. |
| `--year YYYY` | No | The current year | Year used in the LICENSE file. Four digits. |
| `--dir PATH` | No | The repository that contains the script | Folder to set up. |
| `--dry-run` | No | | Show what would change. Change nothing. |
| `--help`, `-h` | No | | Show the help text. |

Write an option with a value as `--name my-tool` or `--name=my-tool`. An empty value is not accepted. Flags such as `--dry-run` and `--help` do not accept `=value`. A value can start with `--`, unless the value is itself an option name.

The script does the following:

1. Writes four files from `templates/`:

   | Template | Becomes |
   |---|---|
   | `templates/README.md` | `README.md` |
   | `templates/LICENSE` | `LICENSE` |
   | `templates/CHANGELOG.md` | `CHANGELOG.md`, which starts with an `[Unreleased]` entry: "First version" |
   | `templates/issue-config.yml` | `.github/ISSUE_TEMPLATE/config.yml`, which points to the private security advisory page of your repository |

2. Fills the placeholders in every other text file. A text file is a file of 2 MB or less with no NUL byte in its first 8 KB. The script skips `.git` and `node_modules`. In `.json` files, it escapes the values so the JSON stays valid.
3. Updates `package.json`: name, description, author, homepage and repository. It sets the version to `0.1.0` and removes the `init` script.
4. Removes the four template files, `scripts/init.mjs` and `scripts/init.test.mjs`. It removes the `templates/` folder only if the folder is then empty.

The script also prints a note for each file that still contains an uppercase name in double curly braces that it does not know.

Run it with `--dry-run` first to see the list of changes. The script runs only once: after the first run, the template files are gone, and a second run stops with an error.

| Exit code | Meaning |
|---|---|
| `0` | Success. |
| `1` | A template file is missing (init already ran), `package.json` is not valid JSON, or a write or delete failed. After a failed write or delete, the message says that some files may already be changed. |
| `2` | An option is wrong or missing, or the author or GitHub user is not given and cannot be read from Git. |

#### Placeholders

Write a placeholder as its name inside double curly braces. The script replaces it in every text file.

| Placeholder | Value | Default |
|---|---|---|
| `{{REPO_NAME}}` | Value of `--name` | None (required) |
| `{{DESCRIPTION}}` | Value of `--description` | None (required) |
| `{{AUTHOR}}` | Value of `--author` | `git config user.name` |
| `{{GITHUB_USER}}` | Value of `--github-user` | Owner of the `origin` remote |
| `{{WEBSITE}}` | Value of `--website` | None. `[{{AUTHOR}}]({{WEBSITE}})` becomes the plain author name |
| `{{YEAR}}` | Value of `--year` | The current year |

Other names are left unchanged. For example, GitHub Actions expressions in `.github/workflows/ci.yml` stay as they are.

### Check a README: `readme-check.mjs`

```bash
node scripts/readme-check.mjs [file] [--min N] [--json]
```

`npm run readme:check` runs it on `README.md`.

| Option | Default | Description |
|---|---|---|
| `file` | `README.md` | The README to check. Give one file at a time. |
| `--min N` | `80` | Fail when the score is below `N`. Use a number from 0 to 100. An empty value is not accepted. You can also write `--min=N`. |
| `--json` | Off | Print the result as JSON instead of text. |
| `--help`, `-h` | | Show the help text. |

The check passes when the score reaches the minimum and no blocking check fails.

| Exit code | Meaning |
|---|---|
| `0` | The check passed. |
| `1` | The score is below the minimum, or a blocking check failed. |
| `2` | An option is wrong, or the file does not exist or cannot be read. |

The score is the total weight of the checks that pass. A blocking check fails the whole run, whatever the score.

| Check | Weight | Blocking | Passes when |
|---|---|---|---|
| Title | 10 | No | The README has a top-level title: a `#` heading, a line underlined with `===`, or an `<h1>` element. |
| Description | 15 | No | The first line of text under the title has 20 to 250 characters. Badges and images are ignored. |
| Quick start | 15 | No | A heading contains "Install", "Installation", "Installing", "Quick start", "Getting started", "Setup" or "Set up". |
| Code block | 10 | No | There is at least one fenced code block. |
| Usage | 10 | No | A heading contains "Usage", "Example", "Examples" or "How to use". |
| License | 10 | No | A heading contains "License" or "Licence". |
| Placeholders | 10 | Yes | No placeholder in double curly braces is left in the visible text. |
| Todo | 0 | Yes | No `TODO` is left in the visible text. |
| Relative links | 10 | No | Every local link and image points to a file that exists. |
| Image alt text | 5 | No | Every image has alt text. |
| Length | 5 | No | There are at least 80 words outside code blocks and HTML comments. |

What the checks read:

- The placeholders and todo checks skip code blocks, HTML comments and inline code.
- The other checks skip code blocks and HTML comments. This covers headings, the description, links and the word count.
- A code block can start with a fence of any length, made of backticks or tildes. The fence can be indented. A block without a closing fence runs to the end of the file.
- Inline code is shown as plain text, so a link, image or HTML comment marker inside inline code is not read as one.
- A link path is relative to the README's folder. A path that starts with `/` is relative to the repository root: the nearest folder above the README that contains `.git` or `package.json`.
- A link that leads outside the repository root counts as broken, even if the file exists on your computer, because it is not published with the repository.
- Link paths with parentheses, links with a title, and reference links such as `[guide]: docs/guide.md` are all checked.

Here is the output for a short README that needs work:

```text
readme-check: README.md

PASS  Title: "my-tool"
FAIL  One-line description (7 characters)
      Fix: Under the title, add one sentence (20 to 250 characters) that says what the project does and for whom.
PASS  Quick start section: "Install"
FAIL  No code block
      Fix: Show the exact command or code to run in a fenced code block.
FAIL  No usage or example section
      Fix: Add a "## Usage" section with one realistic example.
FAIL  No license section
      Fix: Add a "## License" section that names the license and links to the LICENSE file.
PASS  No leftover placeholders
FAIL  1 TODO note(s) left
      Fix: Write the missing text and remove every "TODO".
FAIL  Broken relative links: docs/guide.md, screenshot.png
      Fix: Fix or remove links to files that do not exist in the repository.
FAIL  Images without alt text: screenshot.png
      Fix: Describe every image in its alt text, for example: ![Screenshot of the report](docs/report.png).
FAIL  18 words outside code blocks and comments
      Fix: Explain a bit more: what problem it solves, and what the user gets (aim for at least 80 words).

Score: 35/100 (minimum 80) - failed - must fix: todo
```

The last line names the failed blocking checks after "must fix".

With `--json`, the output has the fields `file`, `min`, `passed`, `score`, `blockers` and `results`. `blockers` lists the ids of the failed blocking checks. Each result has `id`, `weight`, `blocking`, `ok`, `message` and `fix`. The `fix` field is `null` when the check passes.

The CI workflow runs `npm test` and `npm run readme:check` on Ubuntu, Windows and macOS, with Node.js 22 and 24. If your project cannot run on one of them, remove it from the matrix and say so in your README.

## What is included

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.yml        Issue form for bug reports
│   │   ├── config.yml            Turns off blank issues and links to security reporting (replaced by init)
│   │   └── feature_request.yml   Issue form for feature requests
│   ├── workflows/
│   │   └── ci.yml                Runs the tests and readme-check on Ubuntu, Windows and macOS
│   ├── FUNDING.yml               GitHub Sponsors setting (commented out)
│   └── PULL_REQUEST_TEMPLATE.md  Checklist for pull requests
├── docs/
│   └── RELEASE-CHECKLIST.md      Steps to check before a release
├── scripts/
│   ├── init.mjs                  Sets up a new project (removed by init)
│   ├── init.test.mjs             Tests for init.mjs (removed by init)
│   ├── readme-check.mjs          Scores a README and prints fixes
│   └── readme-check.test.mjs     Tests for readme-check.mjs
├── templates/                    Files that init writes into the project (removed by init)
│   ├── CHANGELOG.md              Changelog for the new project
│   ├── issue-config.yml          Issue settings for the new project
│   ├── LICENSE                   MIT license for the new project
│   └── README.md                 README layout for the new project, with TODO lines to replace
├── .editorconfig                 Shared editor settings
├── .gitattributes                Line endings and binary files
├── .gitignore                    Files Git should ignore, including secrets
├── CHANGELOG.md                  Changes in each version
├── CODE_OF_CONDUCT.md            Rules for respectful discussion
├── CONTRIBUTING.md               How to report bugs and send changes
├── LICENSE                       MIT license
├── package.json                  Project data and npm scripts
├── README.md                     This file
└── SECURITY.md                   How to report a security problem
```

## Release checklist

Before you publish a new project or tag a release, go through [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md). It covers tests, the README, the license and changelog, and a check for secrets and private data.

## Contributing

Bug reports and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start. To report a security problem, follow [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).

Made by [malik7mb7](https://malik7mb7.com/en/).
