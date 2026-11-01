# Installed CLI sign-in

The installed CLI signs in at `POST /sfx/v1/session`, keeps the token in the OS secure store, verifies it at
`GET /sfx/v1/session`, and revokes it at `POST /sfx/v1/session/logout`.
Use `sfx-api login --endpoint https://sfx-api-test.azurewebsites.net` at a private terminal,
then `sfx-api whoami --json`. An identity from the retired slot requires a fresh login.

For installation and command usage, see [the CLI](../tools/sfx-api/README.md) and
[frontend and writer acceptance](frontend-release.md).
