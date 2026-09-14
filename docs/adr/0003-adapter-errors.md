# Adapters throw typed errors, never Result unions

Adapter methods throw `AdapterError` (an `Error` carrying a `FailureCode`) instead of returning `{ ok, data | error }` unions. Result unions pushed `if (!ok)` branching into every route handler, left `code` optional so the HTTP mapper needed a fallback, and blurred programmer errors into operational failures. Throwing matches oRPC's `ORPCError` style on the other side of the handler: routes catch `AdapterError` and map `code` to status in one place.
