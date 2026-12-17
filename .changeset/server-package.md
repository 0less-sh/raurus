---
"@raurus/server": minor
---

Add the `@raurus/server` fetch-first backend package built on oRPC beta with OpenAPI/Scalar docs and ArkType schema validation: `createRaurusServer` with a configurable path, placeholder CRUD and presigned asset upload routes, `ObjectStorage` seam with `s3mini`/R2/S3 presets, and `ContentRepository` adapters for memory, SQL (D1, Turso, Postgres, generic SQL), and Mongo. Includes Scalar/OpenAPI endpoints (`{path}`, `{path}/spec.json`) and structured error responses with validation issues.
