# @raurus/vue

Vue 3 components and composables for Raurus visual editing built on `@raurus/core`. The package exposes `RaurusProvider`, editable components, Drawer/Launcher/IdTooltip components, Page path helpers, and Raurus UI theme helpers.

## Install

```sh
pnpm add @raurus/vue vue @ui-sdk/core
```

`vue` and `@ui-sdk/core` are peer dependencies.

## Usage

```vue
<script setup lang="ts">
import "@raurus/vue/style.css";
import { RaurusEditableText, RaurusProvider } from "@raurus/vue";
</script>

<template>
    <RaurusProvider :enable-edit="true">
        <RaurusEditableText as="h1" id="hero-title">
            Edit this page
        </RaurusEditableText>
    </RaurusProvider>
</template>
```

Give each editable a stable explicit `id` or `placeholderId`. `@raurus/vue/style.css` forwards `@raurus/core/style.css`.

For Browser editing, install the optional `@raurus/browser-vue` package:

```ts
import { useRaurusBrowser } from "@raurus/browser-vue";
import { RaurusProvider } from "@raurus/vue";

const browser = useRaurusBrowser();
```

`RaurusProvider` takes `:key="browser.providerKey.value"` and `v-bind="browser.providerProps.value"`, matching the React binding. `RaurusBrowserProvider` wraps the same setup when the app does not need `clear()` or `flush()`.
