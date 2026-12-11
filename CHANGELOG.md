# Changelog

All notable changes to repo-starter are listed here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-11

### Changed

- `init` no longer writes a built-in author into a new project. `--author` and `--github-user` are taken from the options or from Git (`git config user.name` and the GitHub `origin` remote), and init stops with exit code 2 when neither gives a value. `--website` has no default; without it, the README ends with the author's name and no link.
- CI runs on macOS as well as Ubuntu and Windows.
- CONTRIBUTING: shared rules for command-line tools, invisible characters, byte order marks and line endings.

### Fixed

- `readme-check`: a README that starts with a byte order mark (as Notepad saves it) is read correctly instead of failing with "No top-level title".
- `readme-check`: HTML links (`<a href="...">`) are checked like Markdown links.

- `init`: empty option values, GitHub user names with slashes or spaces, multi-line author names and website links with parentheses are rejected instead of producing broken files and links.
- `readme-check`: links, images and `<!--` inside inline code are no longer read as markup.
- `readme-check`: a `---` line after a code block no longer turns the text before the block into a heading.
- `readme-check`: links that lead outside the repository root count as broken.
- CI: the checkout step no longer keeps the access token in the Git settings, and each job stops after 10 minutes.

## [0.1.0] - 2026-12-10

### Added

- Community files: LICENSE (MIT), CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG.
- GitHub issue forms, pull request template and CI workflow.
- `scripts/init.mjs`: fill the placeholders and set up a new project in one command.
- `scripts/readme-check.mjs`: score a README and print exact fixes.
- README template and release checklist.
