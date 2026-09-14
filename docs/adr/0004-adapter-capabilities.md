# Capabilities, not apiVersion or optional methods

Adapters declare optional behavior via explicit capability flags rather than an unchecked `apiVersion` string or optional-method presence checks. `apiVersion: "1"` was declared by every adapter and read by nothing; `if (!storage.x)` guards pushed contract discovery to call sites and let test doubles lie about support. Capabilities make partial implementations visible in the type system.
