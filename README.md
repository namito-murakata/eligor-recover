# eligor-recover

A **recovery snapshot** of the *Eligor / FlashArb* Ethereum flash-loan arbitrage
research project. This repository is published for reading, auditing and
archaeological purposes only. It is **deliberately not runnable as-is**.

> ⚠️ **This is not a turnkey bot.** Critical artefacts (runtime secrets,
> captured transaction material, signing identities and dependency trees) are
> intentionally absent. See [DEGRADATION.md](DEGRADATION.md) for the full list
> of what was removed and why.

---

## What this project is

Eligor is an Ethereum mainnet arbitrage experiment. It watches Uniswap-style
V2/V3 pools, compares quoted routes, and — when a spread survives gas and fees
— attempts an atomic two-leg swap through a purpose-built receiver contract.

The codebase grew around a small set of concerns:

| Area | Directory | Purpose |
| --- | --- | --- |
| Contracts | `contracts/` | Solidity receiver and gas-sponsor contracts |
| Build / audit | `audit/` | Compilation, verification and patch tooling |
| Execution | `scripts/` | Monitoring, simulation and provider helpers |
| Simulation | `sim/` | Local web/simulation harness |
| Inspection | `inspect/` | Read-only chain inspection utilities |
| Kernel | `AUGUSTINUS/` | Identity and "word kernel" layer |
| Snapshots | `ZERO_*.json`, `FLASH_ARBITRAGE*.json` | Recorded chain state and routes |
| Documentation | `*.md` | Operational notes and handover material |

## Status

- **Archival, not maintained.** The snapshot captures a point-in-time working
  tree. Several scripts reference files that are not distributed here.
- **Degraded on purpose.** Anything that would make the project immediately
  operable has been stripped. Reconstructing a working environment requires
  independent effort and is not supported.
- **No warranty.** Nothing here is audited for production safety. Do not point
  any of it at real funds without a full independent review.

## Security model (as designed)

The original system treated the signing key as strictly environment-bound:

- The wallet private key was never written to source, logs or files. It was
  read from a single environment variable at runtime.
- Real-money paths (signing, broadcast, bundle submission) were gated behind
  explicit human confirmation.
- A hard profit floor prevented low-margin execution unless manually lowered.

None of those guards are meaningful in this repository because the runtime
environment they protect is absent. Treat the code as educational.

## Repository layout notes

- `.env.example` lists the environment variable **names** only. No values.
- No private keys, seed phrases, API tokens or signed authorisation payloads
  are present.
- `MATERIALS/`, `.tmp/`, `*.pem`, backup files (`*.bak.*`) and build outputs
  are excluded.

## Reading order

1. [`DEGRADATION.md`](DEGRADATION.md) — what was removed.
2. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — how the pieces fit.
3. [`docs/SECURITY.md`](docs/SECURITY.md) — the original safety model.
4. `contracts/` and `audit/` — the on-chain surface.
5. `scripts/` — how execution was intended to work.

## Legal

Copyright © 2026 Namito Murakata. All rights reserved.

No licence is granted, express or implied. The source is provided for reading
and review; it may not be copied, modified, distributed or used to operate any
system without prior written permission from the copyright holder.
