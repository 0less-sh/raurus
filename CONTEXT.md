# Raurus

Framework-agnostic visual editing library built with UI SDK Web Components. Raurus renders editable HTML elements, tracks selection and editing state, and keeps a per-page placeholder store that consumers read and upsert.

## Language

**Placeholder**: A piece of page content addressed by a page-local `id`, with the text, image, or link data currently shown for it. _Avoid_: field, slot, editable content

**Placeholder store**: The client-side map from **Placeholder** id to its `Data`, held by the **Provider** and seeded through `initialPlaceholders`. _Avoid_: cache, registry, state store

**Provider**: The `<raurus-provider>` element that owns **Edit mode**, **Selection**, **Editing**, and the **Placeholder store** for the page content it wraps. _Avoid_: context, root, state holder

**Editable field**: A `<raurus-editable>` element whose first HTML child (`div`, `span`, `h1`–`h6`, `p`, `a`) renders its **Placeholder**. _Avoid_: editable component, editable element, wrapper

**Edit mode**: Whether **Placeholder**s respond to **Selection** and **Editing** instead of behaving like plain content. Controlled by the **Provider**'s `enable-edit` attribute — removing it turns Edit mode off — or toggled through `setEditMode` when that attribute is absent. _Avoid_: editing state, design mode, authoring

**Selection**: The single **Placeholder** currently marked in **Edit mode**, if any. Selecting happens on the first click and does not focus or edit the placeholder. _Avoid_: active, focus, hover

**Editing**: The single **Placeholder** currently made editable in **Edit mode**, entered on a click while selected. Its bound element becomes `contentEditable` and receives focus until blur or deselection. _Avoid_: focus, active, open

**IdTooltip**: The overlay showing the `id` of the hovered, selected, or edited **Placeholder** in **Edit mode**. _Avoid_: badge, label, tooltip

**Drawer**: The mirror editor overlay shown in **Edit mode** for the selected **Placeholder**, with a form derived from its placeholder data type and positioned opposite the selected **Editable field**. _Avoid_: panel, inspector, modal

**Mirror editing**: Bidirectional synchronization between an **Editable field** and the **Drawer** form, updating both the **Placeholder store** and the rendered element. _Avoid_: two-way binding, linking
