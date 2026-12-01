# Security model (original)

## Key handling

- The signing key lives in one environment variable (`df_wallet`).
- It is never written to source, logs or files.
- `.env.example` records the variable *name* only.

## Execution gates

- Real-money operations require explicit human confirmation before running.
- The profit floor is not lowered without explicit instruction.
- A constant-time-ish confirmation gate sits in front of broadcast and bundle
  submission.

## Audit artefacts

- `.tmp/` held captured calldata and signed transactions for post-hoc review.
  It is excluded from this public snapshot.

## What is missing here

- The private key and any derived addresses/keys.
- API tokens for RPC, search and browserless providers.
- Captured transaction material.

Treat anything remaining in this repository as non-secret and publicly
readable.
