# Contributing

Thank you for taking the time to help. Small, focused contributions are the easiest to review and merge.

## Report a bug or ask for a feature

Open an issue and pick the right form. For bugs, include the steps to reproduce, what you expected, and what happened.

For security problems, do not open a public issue. Follow [SECURITY.md](SECURITY.md) instead.

## Make a change

1. Fork the repository and create a branch from `main`.
2. Install Node.js 22 or newer.
3. Make your change. Keep it small and on one topic.
4. Run the checks:

   ```bash
   npm test
   npm run readme:check
   ```

5. Add a line to the `Unreleased` section of [CHANGELOG.md](CHANGELOG.md) if users will notice the change.
6. Open a pull request and fill in the template.

## Style

- Follow the settings in `.editorconfig`.
- Write clear names and short functions. Add a test for every bug fix and new feature.
- Write documentation in plain English. Short sentences are better than long ones.
- Write invisible characters (byte order mark, zero-width and direction marks) as escapes such as `\uFEFF`, never as the literal character. Nobody can review a character they cannot see.
- Text read from files may start with a byte order mark or use Windows line endings (`\r\n`). Remove the mark and normalise line endings before you parse or hash the text.

## Command-line tools

If the project has a command-line tool, follow the same rules as the other tools made from this template:

- `--help` (and `-h`) works as the first argument and after a command, prints to standard output, and exits with 0.
- `--version` (and `-v`) prints the version read from `package.json`. Do not write the version in a second place.
- Options accept both `--name value` and `--name=value`.
- Exit codes: `0` success, `1` the tool found a problem, `2` wrong usage. A tool that needs more codes documents them in its README. When several apply, the highest-priority code is the one listed first in the README table.
- Usage errors go to standard error, followed by a short hint.

By contributing, you agree that your work is licensed under the [MIT License](LICENSE) of this project.
