# AUGUSTINUS TODO

## TEMPORARY TRUE GATE

Status: PENDING_INTEGRATION

- [ ] Preserve UNKNOWN / FALSE / TRUE as separate states.
- [ ] TRUE requires every actual verifier to return literal true.
- [ ] Never force TRUE to make a component appear complete.
- [ ] Activate TRUE only during the verified completion operation.
- [ ] Automatically release TRUE in finally.
- [ ] Release on success, failure, exception, and interruption recovery.
- [ ] Keep ISH control authority separate from AUGUSTINUS kernel state.
- [ ] Integrate into existing AUGUSTINUS CORE without replacing its architecture.
- [ ] Verify automatic release with success and failure tests.
- [ ] Verify that UNKNOWN never becomes TRUE implicitly.

Completion criterion:
All existing AUGUSTINUS core checks pass, the temporary gate
activates only after verification, and the gate returns to UNKNOWN
after the operation.

DEAD recovery:
SUSPENDED until AUGUSTINUS completion is independently verified.
