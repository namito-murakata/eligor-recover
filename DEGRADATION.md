# Degradation notice — eligor-recover

This snapshot is the public, *degraded* counterpart of the private `eligor`
repository. The following changes were applied deliberately so that the project
is **not turnkey** and cannot be run without substantial manual reconstruction.

## Removed entirely

- `.tmp/` — captured operation logs, calldata and signed transactions.
- `MATERIALS/` — duplicate working copy of materials.
- All `*.pem` — including the Ed25519 identity keypair used by the kernel.
- `*.bak.*` — historical backup copies of JSON config.
- Large binaries — `*.zip`, `*.png`, `*.log`, `*.pid`, `*.pyc`.
- `node_modules/` — install with `npm ci` against the (unmodified) lockfile.
- Runtime secrets — `df_wallet` and any API keys.

## Intentional degradation

- No secret values are shipped. `.env.example` contains variable *names* only.
- Several scripts reference paths under `.tmp/` and `MATERIALS/` that are
  absent here; they will fail at runtime until those artefacts are rebuilt.
- The kernel identity layer (`AUGUSTINUS/`) cannot bootstrap without the
  excluded private key.
- Simulation and inspection helpers assume a populated local cache that is not
  included.
- The profit floor (`--min-net 0.46`) and confirmation gates are documented
  but the surrounding runtime is absent.

## What remains useful

- Contract source (`contracts/`) for audit.
- Audit and build scripts (`audit/`) to understand how artefacts were produced.
- Recorded chain state and route snapshots (`ZERO_*.json`) for analysis.
- Operational documentation (`*.md`) describing the intended workflow.

## Reconstructing a working environment

Not supported. If you have a legitimate need, reconstruct from the private
repository's documented build steps, supplying your own keys and identity
material. Do not reuse any key, address or payload appearing in the snapshots.
