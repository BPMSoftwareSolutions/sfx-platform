# Installed CLI sign-in

The installed CLI, built 22 October, keeps the token in the OS secure store, verifies it at `GET /auth/v1/session`
and revokes it at `/auth/v1/logout`. It starts and reads runs at `/v1/runs`. The copy in this repository uses
`/sfx/v1/*` instead and [can't use the same session](../clients/api/README.md#the-copy-in-this-repository-picks-another-address).

Run `sfx login` once at a private terminal. It asks for a username and password, never a URL. Run
`sfx-api whoami --json` to check the session.
After that, call a capability by name: `sfx-api capability observe <capability> --input <input> --json`.
[It needs no endpoint](sla/product-contract.md#calling-a-capability-needs-no-endpoint). Sign in again only when
`whoami`, with no endpoint, reports no valid session.

`--endpoint` and `SFX_API_ENDPOINT` are for deployment and tests, never a fix for a failing capability. Each
address has its own session, and `sfx login --endpoint` also replaces the address the client has saved.

This guide is for the CLI only. The desktop's sign-in sheet does ask for a URL: see [desktop sign-in](desktop-sign-in.md).

For installation and command usage, see [the CLI](../clients/api/README.md) and
[frontend and writer acceptance](frontend-release.md).
