---
"@raurus/server": major
---

Replace ArkType validation with Valibot across `@raurus/server`, expose Valibot schemas through Standard Schema and Standard JSON Schema for oRPC/OpenAPI generation, and remove ArkType AOT precompilation from workspace examples and server tooling. Validation issues in API error responses now follow Valibot's Standard Schema path shape (`{ key }` segments).
