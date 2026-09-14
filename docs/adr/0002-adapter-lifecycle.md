# Explicit adapter lifecycle, no lazy Proxy

Adapters initialize explicitly (`init` awaited once at startup) and shut down via `close`. Lazy initialization hidden inside a `Proxy` was removed because it deferred connection failures to the first request, made health checks lie (a check triggered the very init it measured), broke `this`-bound implementations, and relied on a global `Symbol.for` marker. Explicit startup failure is preferable to first-request failure.
