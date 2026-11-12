# Linux API client

**Status: proposal, not implemented.** No vault manager, CLI or Linux package in any
repository implements this design as of 2026-11-07. The example endpoint below is the
stopped legacy staging slot; the declared API is `https://sfx-api-test.azurewebsites.net`.

A minimal Linux client for an SFX API. Its only inputs are an API URL and an API key.
It is a separate path from the desktop app's Electron session store and keyring policy,
and it ships with the Linux install.

## Components

| Component | Responsibility |
| --- | --- |
| node-vault-manager | Stores the API URL, API key and related endpoint settings. Owns encryption at rest and is the only component that touches the secret. |
| node-cli | Reads credentials from the vault at runtime, logs in to SFX and makes API requests. Stores nothing. |

The credential flow is: vault → CLI memory → HTTPS request. It never enters CLI
configuration, arguments, environment variables or logs.

## Setup

1. Set the endpoint in the vault:

   ```text
   sidefx-vault set api.url https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net
   ```

2. Set the API key through an interactive prompt, not a command-line argument:

   ```text
   sidefx-vault set api.key
   ```

3. Confirm the stored names without printing values:

   ```text
   sidefx-vault list
   ```

4. Run the CLI. It resolves the vault at startup, logs in and issues requests:

   ```text
   sidefx-api <request>
   ```

Command names are provisional; the two components and the credential boundary are not.

## Runtime flow

1. The CLI asks the vault manager for the endpoint and key.
2. The vault decrypts in memory and returns the values to the CLI.
3. The CLI logs in to SFX using those credentials.
4. The CLI sends the request with the authenticated credential.
5. The CLI discards the credential at exit.

The CLI has no credential file and no fallback store. If the vault cannot provide
the credential, the CLI fails with a clear error and a non-zero exit code.

## Linux install

The Linux package installs both entry points on `PATH`. The client has no keyring,
D-Bus or Electron dependency and must work headless. The vault file is owned by the
vault manager, restricted to the installing user, and located independently of the
desktop app's Electron profile.

## Failure behavior

| Condition | Behavior |
| --- | --- |
| Vault or key missing | Clear error, non-zero exit; no prompt fallback |
| Vault locked or unreadable | Clear error, non-zero exit; no plaintext fallback |
| Key rejected by the API | Surface the API response; never log the credential |
| Request fails | Report the failure; retain no credential |

## Out of scope

- Replacing the desktop app or its sign-in screens.
- Issuing API keys or changing the API.
- Synchronizing credentials across machines.
- Combining this client with the desktop's keyring or session store.

## Acceptance

- On a clean Linux install: set the URL and key in the vault, run the CLI, receive a
  successful API response.
- The CLI leaves no credential copy behind.
- The flow works without secret-service or a desktop keyring.
- The key never appears in shell history, arguments, environment or logs.
