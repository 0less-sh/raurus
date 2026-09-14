# Raurus

Server runtime that persists placeholder metadata and stores assets on behalf of frontends.

## Language

**Database adapter**: The component that persists and reads placeholder metadata by pathname. _Avoid_: database factory, database instance, store

**Storage adapter**: The component that stores binary assets and issues upload URLs. _Avoid_: storage factory, storage instance, bucket, S3

**Adapter factory**: A synchronous, side-effect-free function that builds an adapter from config. All I/O happens later in `init`. _Avoid_: constructor, provider, plugin

**Capability**: A declared piece of optional behavior on an adapter (e.g. presigned uploads). Consumers check the flag, never method presence. _Avoid_: apiVersion, optional method, feature flag
