# @raurus/next-intl

## 0.1.2

### Patch Changes

- Updated dependencies [[`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411), [`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411)]:
  - @raurus/core@0.2.0

## 0.1.1

### Patch Changes

- [#31](https://github.com/0less-sh/raurus/pull/31) [`57ecebb`](https://github.com/0less-sh/raurus/commit/57ecebbde1c5bf7115b000483d5116a05d8e4b87) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Retrigger the Changesets release for all published `@raurus/*` packages.
- Updated dependencies [[`57ecebb`](https://github.com/0less-sh/raurus/commit/57ecebbde1c5bf7115b000483d5116a05d8e4b87)]:
  - @raurus/core@0.1.1

## 0.1.0

### Minor Changes

- [#28](https://github.com/0less-sh/raurus/pull/28) [`2381839`](https://github.com/0less-sh/raurus/commit/23818391d1d11f52865ba747d6383700b2a5ebbc) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Add separate i18n library adapter packages built on `@raurus/core/page-paths`:

  - `@raurus/paraglide`: `createParaglideRaurusPagePaths`, `createSharedLocaleParaglideRaurusPagePaths`, and `createCookieLocaleParaglideRaurusPagePaths` accept generated Paraglide `deLocalizeUrl`/`localizeUrl`/`locales`/`baseLocale` (optional `getLocale`/`origin`) to build locale-qualified/shared/cookie Page ids and localized hrefs from compiled `urlPatterns`.
  - `@raurus/next-intl`: `createNextIntlRaurusPagePaths`, `createSharedLocaleNextIntlRaurusPagePaths`, and `createCookieLocaleNextIntlRaurusPagePaths` accept next-intl `defineRouting` config, supporting `always`/`as-needed`/`never` prefixes, custom `localePrefix.prefixes`, and localized `pathnames` (static, dynamic, catch-all, and optional catch-all templates) in both directions without importing next-intl middleware/runtime.
  - `@raurus/i18next`: `createI18nextRaurusPagePaths`, `createSharedLocaleI18nextRaurusPagePaths`, and `createCookieLocaleI18nextRaurusPagePaths` derive supported locales/default locale/current language from an initialized i18next instance (`supportedLngs`, stored resources, `fallbackLng`, `lng`, active languages) with explicit `locales`/`defaultLocale` overrides, support `always`/`as-needed`/`never` prefixes, and accept optional framework path-translation hooks.
  - Each adapter package depends on `@raurus/core` and imports only the pure `@raurus/core/page-paths` subpath, re-exports `RaurusPagePaths` and contract option types, and keeps Raurus interface copy English-only. Apps install/import the adapter for their i18n library without declaring or importing `@raurus/core` directly; examples `tstart`/`tstart-cf` now use `@raurus/paraglide` and `vinext` uses `@raurus/next-intl` instead of direct `@raurus/core/page-paths` imports. App middleware, locale detection, redirects, and content/navigation translation remain app-owned; domain-based next-intl locale selection is not inferred.

### Patch Changes

- [#29](https://github.com/0less-sh/raurus/pull/29) [`19d6634`](https://github.com/0less-sh/raurus/commit/19d663419380b91ecd5c37cf13d620bdc3cbaa4e) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Make all public `@raurus/*` packages ready for npm publication: add package READMEs for `@raurus/react` and `@raurus/server`, include the MIT license with every public package, add `prepublishOnly` build hooks to `@raurus/react`, `@raurus/tstart-react`, and `@raurus/vinext`, add author metadata to `@raurus/tstart-react` and `@raurus/vinext`, and remove the leftover `bumpp` release script and devDependency from `@raurus/react` now that releases use Changesets. `@raurus/vite-custom-plugins` and `@raurus/e2e` remain private and unpublished.
- Updated dependencies [[`d67eca9`](https://github.com/0less-sh/raurus/commit/d67eca9c842f33e27f37f04da2e65bbea2d43a2c), [`c5affd5`](https://github.com/0less-sh/raurus/commit/c5affd57bdef4152c26a05ee5def7da702cc9684), [`ff757ca`](https://github.com/0less-sh/raurus/commit/ff757cac602faec0dd4869b4dc726a1b3573101f), [`39ac5a4`](https://github.com/0less-sh/raurus/commit/39ac5a44336a31d1196e645ef7db07c9585c39ff), [`a6682f9`](https://github.com/0less-sh/raurus/commit/a6682f99619909b10039be54ec33852754f29c53), [`8efdd08`](https://github.com/0less-sh/raurus/commit/8efdd080451448efca08e4a2498579dc2e81f4db), [`b70058b`](https://github.com/0less-sh/raurus/commit/b70058b8551b0209ed53fb89c288e20c47c5244d), [`0e6d084`](https://github.com/0less-sh/raurus/commit/0e6d084265dabf0ac9c58eeae3b8609160b8bea0), [`7c7fe71`](https://github.com/0less-sh/raurus/commit/7c7fe7150327832aa2c3553e44290f536e704b47), [`f33139b`](https://github.com/0less-sh/raurus/commit/f33139b9dc6f8a30f8dfcc123970a3a2cb9452cf), [`4d84977`](https://github.com/0less-sh/raurus/commit/4d849778db833cedda16355b4270a160b13842a9), [`8c37867`](https://github.com/0less-sh/raurus/commit/8c37867c869c6a0934793f281941d1404a66e99a), [`19f7d44`](https://github.com/0less-sh/raurus/commit/19f7d44fcc9a497c8d596537a354d4309357aaf4), [`2626440`](https://github.com/0less-sh/raurus/commit/2626440fcf21e6af0e96ff173e59a8c63009b262), [`6cc0288`](https://github.com/0less-sh/raurus/commit/6cc02887ed72feeab7d50ff8320767b19716c9dd), [`d26265d`](https://github.com/0less-sh/raurus/commit/d26265d2893bb7585dc85baf88bbe38b9ea7fb6e), [`19d6634`](https://github.com/0less-sh/raurus/commit/19d663419380b91ecd5c37cf13d620bdc3cbaa4e), [`c5f9a1d`](https://github.com/0less-sh/raurus/commit/c5f9a1d42d82368caef70f8a74ed97d83b9b2271), [`61cc7ad`](https://github.com/0less-sh/raurus/commit/61cc7add3bde41001a168262fcd0fc36418a0c11), [`87ac9db`](https://github.com/0less-sh/raurus/commit/87ac9db3ee5c3a9d1868410988f90a7b3a8c5a97), [`39ac5a4`](https://github.com/0less-sh/raurus/commit/39ac5a44336a31d1196e645ef7db07c9585c39ff), [`cbd37a2`](https://github.com/0less-sh/raurus/commit/cbd37a2324d25921f40eee387557bbc0ff10cb58)]:
  - @raurus/core@0.1.0
