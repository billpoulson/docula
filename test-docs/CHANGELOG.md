# Changelog

All notable changes to the Acme API are documented here.

## [1.0.0] - 2020-06-15

Initial release.

- REST API for widgets
- Basic auth
- Documentation site at docs.acme.example.com

## [1.1.0] - 2021-03-01

- Added pagination to `GET /widgets`
- Deprecated Python 2.7 support
- Config format changed from JSON to YAML (postponed to 1.2)

## [1.2.0] - 2022-11-01

- Config now uses `config.yaml` instead of `config.json`
- `API_KEY` env var renamed to `ACME_API_KEY`
- Removed `type: "pro"` for widgets; use `premium` instead
- Max page size increased to 100

---

For the latest releases, visit https://github.com/acme/api/releases.
