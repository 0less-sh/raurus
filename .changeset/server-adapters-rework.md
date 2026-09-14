---
"@raurus/server": major
---

# @raurus/server — adapter system reimplementation

**Breaking changes**

- Adapter methods throw `AdapterError` (with a required `FailureCode`) instead of returning `AdapterAPIResult<T>` unions. `Success`, `Failure`, and `AdapterAPIResult` are removed from `@raurus/server/core`. Route handlers catch `AdapterError` and map `code` via `failureCodeToStatus(code)` (now required, no fallback).
- `apiVersion: "1"` is removed from all adapters. Nothing ever read it.
- `RuntimeStorageAdapter` methods (`createPresignedUploadUrl`, `deleteAsset`) are now required. Partial support is declared via `capabilities: { presignedUpload, delete }`; routes check the flag and throw 501 when unsupported.
- `checkConnection()` resolves `void` and throws `AdapterError` (`CONNECTION`) on failure instead of returning a result union. It never triggers `init()`.
- `withAutoInit()` (lazy `Proxy` wrapper) is removed. `raurus()` / `createRuntime()` is now `async` and awaits both adapters' `init()` concurrently at startup — fail fast instead of failing on the first request. After `close()`, adapter methods reject with `AdapterError` (`CONFIGURATION`).
- Adapters moved to per-adapter directories: `@raurus/server/adapters`, `@raurus/server/adapters/libsql`, `@raurus/server/adapters/s3mini`. `LibsqlMetadataAdapterConfig` renamed to `LibsqlDatabaseAdapterConfig`.
- `@libsql/client` and `s3mini` are both peer dependencies (consumer installs drivers).

**Migration**

- Replace `if (!result.ok) ... result.error` branches with `try/catch` on `AdapterError`.
- Replace `if (!storage.createPresignedUploadUrl)` guards with `storage.capabilities.presignedUpload` / `.delete` checks (or rely on the routes, which already do).
- `await raurus({ ... })` — the runtime factory is now async.
