# API Endpoints

Base URL: `https://api.acme.example.com/v1`

## Authentication

All requests require a Bearer token. Obtain one via `POST /auth/login`. The response includes `access_token` and `refresh_token`. Use `getAccessToken()` from the client SDK.

## Widgets

### List widgets

`GET /widgets`

Returns a paginated list. Supports `page` and `limit` query params. The maximum `limit` is 100 (this was increased from 50 in v1.2).

### Create widget

`POST /widgets`

Body:

```json
{
  "name": "string",
  "type": "basic"
}
```

The `type` field accepts `basic` or `premium`. The value `pro` was deprecated and removed in v1.2.

### Get widget

`GET /widgets/:id`

Returns a single widget. Uses the `fetchWidgetById(id)` function internally.

## Errors

- `400` — Bad request (check `validateRequest()` output)
- `401` — Unauthorized
- `404` — Widget not found
- `500` — Server error

See also: [Error handling](https://acme-api.example.com/errors) (external).
