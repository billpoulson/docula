# Docula — Documentation Quality Report

**Workspace:** `test-docs` (current directory)  
**Scan date:** 2025-03-17  
**Files discovered:** 5 markdown files (`.md`); 0 `.mdx` files

---

## 1. Discovered documentation

| File | Path |
|------|------|
| README | `README.md` |
| Contributing | `contributing.md` |
| Changelog | `CHANGELOG.md` |
| API Endpoints | `api/endpoints.md` |
| Installation | `installation.md` |

---

## 2. Issues by file

### README.md

| Severity | Title | Description |
|----------|--------|-------------|
| **high** | Dead external link | Link to [Legacy API](https://httpstat.us/404) is documented as deprecated and returns 404. Should be removed or replaced. |
| **high** | Incorrect / dangerous quick start | Quick start says `node server.js`; installation.md states the project now uses `npm run start`. Users following README may use the wrong command. |
| **medium** | Outdated requirements | Lists Node.js 12.x, Python 2.7 (deprecated), npm 5.x. CHANGELOG states Python 2.7 support deprecated in 1.1.0; Node 12 is EOL. Should recommend current LTS and drop Python 2.7. |
| **medium** | Unverified external link | [Official docs](https://acme-api.example.com/docs) — doc notes "may be moved". Not verified; risk of dead link. |
| **low** | Version alignment | Title says "Acme API v1.2" but requirements and quick start are not fully aligned with v1.2 (e.g. config format, env var names). |

---

### contributing.md

| Severity | Title | Description |
|----------|--------|-------------|
| **high** | Broken internal link | Link to [Issue template](.github/ISSUE_TEMPLATE.md) — `.github/ISSUE_TEMPLATE.md` does not exist in the workspace. |
| **high** | Unverified / likely dead external link | [Code of conduct](https://github.com/acme/coc) — doc states "may 404, link was never verified". Request failed (unreachable or 404). |
| **medium** | Branch name inconsistency | Text says "Submit a pull request against the `main` branch" but also "We use `master` as the default branch in older docs". Confusing; should state single canonical branch. |
| **low** | Outdated code style | Doc states Prettier line length 80 and explicitly notes "The project now uses line length 100; this doc is outdated." Should be updated to 100. |
| **low** | Stale test runner note | "We use Jest; the test runner was Mocha until 2021." Minor historical clutter; optional to trim. |

---

### CHANGELOG.md

| Severity | Title | Description |
|----------|--------|-------------|
| **low** | Unverified external link | "For the latest releases, visit https://github.com/acme/api/releases." Placeholder/acme URL; not verified. |
| **low** | Changelog ends at 2022 | Last entry is [1.2.0] - 2022-11-01. If there have been releases since, entries are missing. |

---

### api/endpoints.md

| Severity | Title | Description |
|----------|--------|-------------|
| **medium** | SDK functions not verifiable in workspace | References `getAccessToken()`, `fetchWidgetById(id)`, and `validateRequest()` from "the client SDK". No matching symbols found in the workspace (this repo is Docula, not Acme SDK). If this doc is meant to describe a real SDK, consider verifying names in the actual SDK repo. |
| **low** | Unverified external link | [Error handling](https://acme-api.example.com/errors) — external; not verified. |
| **low** | Base URL is example | Base URL `https://api.acme.example.com/v1` is clearly example-only; no issue if intentional. |

---

### installation.md

| Severity | Title | Description |
|----------|--------|-------------|
| **high** | Wrong repo URL | Clone step uses `https://github.com/acme/old-repo-url.git`. Doc admits "The repo has moved to `github.com/acme/api` but this doc was not updated." Users may clone the wrong repo. |
| **high** | Wrong env var name | Instructs to "set `API_KEY`". CHANGELOG and installation.md note it was renamed to `ACME_API_KEY` in v1.2. Current instruction is wrong and can cause runtime failures. |
| **high** | Wrong config file / command | Troubleshooting says "Edit `config.json`" for port; doc also states "In v1.2 configuration is in `config.yaml` instead." Step is outdated. README quick start still says `node server.js`; this file correctly says "we now use `npm run start`" — README should be aligned. |
| **medium** | Self-declared stale | First line: "Last updated for Acme API **v1.1**. Some steps may have changed in v1.2." Confirms the doc is not updated for v1.2. |
| **medium** | Node version range | "Node 12 or 14 (LTS). Node 16+ is also supported." Node 12/14 are EOL; should recommend current LTS. |

---

## 3. Link check summary

| URL | Location | Result |
|-----|----------|--------|
| `https://httpstat.us/404` | README.md | **Dead** — documented as deprecated; returns 404. |
| `https://github.com/acme/coc` | contributing.md | **Unreachable / 404** — request failed; doc says "may 404". |
| `https://acme-api.example.com/docs` | README.md | Not verified (doc says "may be moved"). |
| `https://acme-api.example.com/errors` | api/endpoints.md | Not verified (example domain). |
| `https://github.com/acme/api/releases` | CHANGELOG.md | Not verified (example/placeholder). |
| `https://github.com/acme/old-repo-url.git` | installation.md | **Wrong repo** — doc states repo moved to github.com/acme/api. |
| `./installation.md` | README.md | Valid relative link. |
| `.github/ISSUE_TEMPLATE.md` | contributing.md | **Broken** — file does not exist in workspace. |

---

## 4. Git history

- The **test-docs** directory is **untracked** in the git repository (`git status` shows "Untracked files: test-docs/").
- Therefore **no last-modified dates** are available for these files from git.
- This suggests the docs may be fixtures, samples, or not yet under version control; consider adding them to the repo and updating them with code changes.

---

## 5. Code vs documentation

- The **workspace root** is the **Docula** project (Next.js app; `package.json` name is `docula`). The markdown in **test-docs** describes an **Acme API** (widgets, REST API, client SDK).
- So **test-docs** appear to be **sample or fixture documentation**, not the primary docs for the Docula codebase.
- **API/endpoints.md** references client SDK functions (`getAccessToken`, `fetchWidgetById`, `validateRequest`). These were searched for in the workspace; **no matches** in the codebase. That is expected if the Acme SDK lives in another repo. For a single-repo or “docs next to code” setup, consider either moving these docs to the Acme API repo or adding a note that they refer to an external SDK.

---

## 6. Summary

- **Overall health:** **Poor to moderate.** The docs are **inconsistent**, **partially outdated**, and contain **broken or wrong links** and **incorrect instructions** (wrong repo URL, wrong env var, wrong config file and startup command).
- **High-severity issues:** Dead or wrong links (Legacy API 404, Code of conduct, old repo URL), broken internal link (issue template), and **incorrect or dangerous instructions** (wrong clone URL, wrong `API_KEY` name, wrong config file, README still recommending `node server.js` instead of `npm run start`). These can block or mislead users.
- **Medium-severity issues:** Stale or self-declared outdated content (installation for v1.1, contributing branch/code style), outdated requirements (Node 12, Python 2.7), and SDK function names that cannot be verified in this workspace.
- **Low-severity issues:** Unverified example-domain links, outdated Prettier line length, and minor staleness (changelog end date, test runner note).

**Recommendations:**

1. Fix all **high** items first: update repo URL, env var name, config file name, and startup command; remove or replace dead links; add or fix the issue template link.
2. Align **README** with **installation.md** (e.g. `npm run start`, no `node server.js` in quick start).
3. Update **installation.md** and **README** for v1.2 (and current Node LTS); update **contributing.md** (branch name, Prettier 100, remove or verify CoC link).
4. Add **test-docs** to git and keep them in sync with any Acme API or Docula changes, or clearly label them as sample/fixture docs and point to the canonical doc source.
