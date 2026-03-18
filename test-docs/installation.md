# Installation Guide

Last updated for Acme API **v1.1**. Some steps may have changed in v1.2.

## Prerequisites

- Node 12 or 14 (LTS). Node 16+ is also supported.
- Windows users: ensure `npm` is on your PATH.

## Steps

1. Clone the repository:
   ```bash
   git clone https://github.com/acme/old-repo-url.git
   ```
   **Note:** The repo has moved to `github.com/acme/api` but this doc was not updated.

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and set `API_KEY`. The variable was renamed to `ACME_API_KEY` in v1.2.

4. Run the server:
   ```bash
   npm run start
   ```
   The old command was `node server.js`; we now use `npm run start`.

## Troubleshooting

- **Port in use:** Edit `config.json` and change `port`. In v1.2 configuration is in `config.yaml` instead.
