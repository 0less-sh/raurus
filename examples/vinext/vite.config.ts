import { createRequire } from "node:module";

import { precompile } from "@ark/aot/unplugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import { vinextWarningFilterPlugin } from "@raurus/vite-custom-plugins";
import vinext from "vinext";
import { defineConfig } from "vite-plus";

const require = createRequire(import.meta.url);
const reactDomServerEdge = require.resolve("react-dom/server.edge");
const reactClient = require.resolve("react");
const reactDomClient = require.resolve("react-dom");

const e2eStateDir = process.env["RAURUS_E2E_STATE_DIR"];

export default defineConfig(({ mode }) => {
    const isTest = mode === "test";
    return {
        optimizeDeps: {
            // Keep @ui-sdk/core and @ui-sdk/core/renderer in the same module graph.
            // Prebundling only the root entry in the SSR environment creates two
            // copies of its internal WeakMaps and breaks React SSR (usePrimitive).
            exclude: [
                "@ui-sdk/core",
                "@ui-sdk/core/renderer",
                "@ui-sdk/react",
                "@ui-sdk/web",
            ],
        },
        plugins: isTest
            ? []
            : [
                  {
                      // Route handlers run in the RSC environment, where React's exports
                      // map resolves react-dom/server* to the react-server stub. Point
                      // imports at React's edge renderer so @raurus/server can render
                      // admin pages in workerd, and give react-dom's renderer the client
                      // React/ReactDOM entries it expects instead of the react-server
                      // builds selected for the surrounding environment.
                      name: "raurus:react-dom-server-edge",
                      enforce: "pre",
                      resolveId(id, importer) {
                          if (this.environment?.name !== "rsc") {
                              return null;
                          }
                          if (
                              id === "react-dom/server" ||
                              id === "react-dom/server.edge"
                          ) {
                              return reactDomServerEdge;
                          }
                          if (
                              importer !== undefined &&
                              (importer.includes("/react-dom/") ||
                                  importer.includes("\\react-dom\\")) &&
                              !importer.includes("react-dom.react-server")
                          ) {
                              if (id === "react") {
                                  return reactClient;
                              }
                              if (id === "react-dom") {
                                  return reactDomClient;
                              }
                          }
                          return null;
                      },
                  },
                  vinextWarningFilterPlugin(),
                  vinext({
                      nextConfig: {
                          serverExternalPackages: ["react-dom"],
                      },
                  }),
                  cloudflare({
                      viteEnvironment: {
                          name: "rsc",
                          childEnvironments: ["ssr"],
                      },
                      ...(e2eStateDir === undefined
                          ? {}
                          : {
                                persistState: { path: e2eStateDir },
                                inspectorPort: false,
                            }),
                  }),
                  precompile.vite(),
              ],
        test: {
            include: ["e2e/**/*.test.ts"],
            environment: "node",
            testTimeout: 60_000,
            hookTimeout: 120_000,
        },
    };
});
