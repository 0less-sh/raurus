---
"@raurus/server": minor
---

Add the `@raurus/server/storage/r2` subpath export with `r2BucketStorage`. It targets a Cloudflare R2 bucket binding (`env.BUCKET`), fulfills signed same-origin direct upload PUTs itself through `server.fetch`, and implements `headObject`/`getObject`/`deleteObject` with Web APIs only so workers need no R2 S3 credentials or bucket CORS. Also add the `tstart-cf` Cloudflare Workers TanStack Start example using D1 and R2 bindings.
