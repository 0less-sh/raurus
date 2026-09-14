# Fixed database + storage adapter pair

The server depends on exactly two adapters — one database adapter and one storage adapter — threaded explicitly through `CreateRuntimeOptions` and `ServerContext`. A generic kind registry was considered and rejected: with no third kind on the horizon it would be speculative abstraction, and adding a new kind later is a deliberate, visible breaking change rather than silent plugin drift.
