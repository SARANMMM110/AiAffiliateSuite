# Storage

Phase 1 defaults to the local filesystem provider (`STORAGE_PROVIDER=local`) writing under `STORAGE_LOCAL_ROOT`.

S3-compatible configuration is validated through environment variables; the adapter interface is implemented as a stub that fails clearly until wired with an SDK in a later phase.
