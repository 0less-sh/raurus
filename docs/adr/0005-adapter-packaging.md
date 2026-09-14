# Per-adapter directories with peer driver dependencies

Each adapter ships as its own directory (`src/adapters/<name>/`) with an explicit subpath export, and third-party drivers (`@libsql/client`, `s3mini`) are peer dependencies the consumer installs. The previous layout (flat files with a barrel, drivers split between hard and peer dependencies, a tsdown glob matching nonexistent directories) made adapters unimportable by path and surprised consumers' bundles. Cloudflare Workers compatibility is a hard constraint on driver choice.
