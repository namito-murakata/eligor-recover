# Architecture (overview)

Eligor is a two-stage system: *quote* then *execute*.

## Quote stage

1. Fetch pool state from V2/V3 DEX pools (Uniswap-style).
2. Build candidate two-leg routes (token A -> token B -> token A).
3. Estimate gas, fees and slippage.
4. Apply the profit floor (`--min-net 0.46`) and persist only passing routes.

## Execute stage

1. Re-verify the route against live pool state immediately before firing.
2. Build the calldata for the receiver contract.
3. Sign via the environment-bound key (never stored).
4. Broadcast (mempool) or bundle (Flashbots), subject to human confirmation.

## Components

- `contracts/` — receiver + gas sponsor. The receiver performs the atomic
  swap pair and reverts if profit is not realised.
- `audit/` — reproducible build and verification scripts.
- `scripts/` — monitoring, simulation and provider glue.
- `sim/` — local simulation harness.
- `inspect/` — read-only inspection utilities.
- `AUGUSTINUS/` — kernel / identity layer (key material excluded here).

## Notes

This document describes the intended design. The runtime glue that ties the
stages together is part of the degraded snapshot and may not execute.
