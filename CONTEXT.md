# Raurus

Framework-agnostic visual editing library built with UI SDK Web Components. Raurus renders editable HTML elements, tracks selection and editing state, keeps a per-page placeholder store that consumers read and upsert, and separates owner drafts from published page content.

## Language

### Page content

**Page**: A site page identified by its normalized URL pathname, holding a **Draft** and a **Published page** of **Placeholders**. Query strings and trailing slashes do not distinguish Pages. _Avoid_: route, document, screen

**Placeholder**: A piece of page content addressed by a stable, page-local `id`, with text, image (including alt text), or link content. Each **Page** stores a **Draft** and a **Published page** value for it, keyed by `id`. Changing the `id` addresses a different Placeholder. Changing an **Editable field**'s target tag/type keeps the stored value under the same `id`; only content compatible with the target renders (for example, link `href` only on `a` and image content only on `img`). _Avoid_: field, slot, editable content

**Authored content**: The default content written in an **Editable field**'s markup for a **Placeholder** that has no stored content. It renders in place of stored content until the **Owner** changes the Placeholder. _Avoid_: default content, fallback content

**Asset**: An uploaded image that an image **Placeholder** references by URL. _Avoid_: upload, file, media

### Editing

**Provider**: The `<raurus-provider>` element that owns **Edit mode**, **Selection**, **Editing**, and the **Placeholder store** for the page content it wraps. _Avoid_: context, root, state holder

**Placeholder store**: The **Provider**'s map from **Placeholder** id to the content it currently renders, seeded from the **Page snapshot** and swapped to the **Draft** while the **Owner** is in **Edit mode**. _Avoid_: cache, registry, state store

**Editable field**: A `<raurus-editable>` element whose first HTML child (`div`, `span`, `h1`–`h6`, `p`, `a`, `img`) renders its **Placeholder**; the child's tag decides whether the Placeholder holds text, link, or image content. _Avoid_: editable component, editable element, wrapper

**Edit mode**: Whether **Placeholders** respond to **Selection** and **Editing** and the **Page** shows its **Draft** instead of its **Published page**. Requires **Edit capability**: entered through the **Launcher** or a controlled `enable-edit` embed, and toggled through `setEditMode` only when that attribute is absent. _Avoid_: editing state, design mode, authoring

**Selection**: The single **Placeholder** currently marked in **Edit mode**, if any. Selecting happens on the first click and does not focus or edit the placeholder. _Avoid_: active, focus, hover

**Editing**: The single **Placeholder** currently made editable in **Edit mode**, entered on a click while selected. Its bound element becomes `contentEditable` and receives focus until blur or deselection. _Avoid_: focus, active, open

**Capture**: The first read of an **Editable field**'s **Authored content** into the **Placeholder store** when no stored content exists. A Capture is not a user edit and must not trigger a **Save**, mark the **Draft** dirty, change save status, or reach the network. _Avoid_: hydration, sync, initial save

**IdTooltip**: The overlay showing the `id` of the hovered, selected, or edited **Placeholder** in **Edit mode**. _Avoid_: badge, label, tooltip

**Drawer**: The mirror editor overlay shown in **Edit mode** for the selected **Placeholder**, with an autosaving form derived from its content type plus **Publish**, dashboard, logout, and **Drawer position mode** controls. _Avoid_: panel, inspector, modal

**Drawer position mode**: Whether the **Drawer** positions itself automatically near the selected **Editable field** (**auto**, the default) or is docked, dragged, and resized by the **Owner** (**draggable**), with mode, pinned position, and size remembered across edit sessions and **Pages**. _Avoid_: drawer layout, stick mode, panel mode

**Launcher**: The floating on-page control shown to an **Owner** with **Edit capability** while **Edit mode** is off; it cues when a saved **Draft** differs from the **Published page**, and pressing it enters Edit mode and reveals the **Drawer**. _Avoid_: toolbar, button, FAB

**Mirror editing**: Bidirectional synchronization between an **Editable field** and the **Drawer** form, updating both the **Placeholder store** and the rendered element. _Avoid_: two-way binding, linking

### Draft and publish

**Draft**: The editable copy of a **Page**'s **Placeholders** that the **Owner** changes in **Edit mode**; visitors never see it. _Avoid_: working copy, unpublished version, staging

**Published page**: The visitor-facing copy of a **Page**'s **Placeholders**, replaced as a whole by **Publish** and carrying a revision. _Avoid_: published snapshot, live version, public copy

**Save**: Writing **Placeholder** changes to the **Draft**; edits autosave and saved changes stay invisible to visitors until **Publish**. _Avoid_: commit, apply, sync

**Publish**: The explicit act that replaces a **Page**'s **Published page** with its current **Draft** when they differ, recording a new revision. Publishing when **Draft** equals the **Published page** (including both empty) is a no-op that writes no revision and reports nothing published. _Avoid_: save, deploy, release, go live

**Page snapshot**: The server-loaded initial value for a **Page**: its **Published page** **Placeholders** plus the viewer's **Edit capability** and an owner-only unpublished-Draft hint, used to start the **Provider** without a client fetch. _Avoid_: initial data, loader data, SSR state

### Local editing

**Local editing**: Editing **Placeholders** in a browser with no `@raurus/server` runtime, persisting **Local content** in browser storage (IndexedDB) and resolving **Local assets** to object URLs. A local adapter may model both **Draft** and **Published page** values for a **Page**; there is no **Owner** or **Admin surface**. _Avoid_: serverless, offline mode, local mode

**Local content**: The **Draft** and **Published page** **Placeholder** values stored for a **Page** in browser storage by **Local editing**, scoped per browser and origin. _Avoid_: local data, browser cache

**Local asset**: An image Blob stored in browser storage under a stable local asset id; its object URL is a runtime handle, not persisted identity. _Avoid_: local upload, blob asset

### Owner and admin

**Owner**: The single account that can enter **Edit mode** and use the **Admin surface**. Created once by **Setup**; there is no public signup. _Avoid_: admin, user, editor, author

**Edit capability**: Whether the current viewer may enter **Edit mode** and change the **Draft**; granted by an **Owner** session. _Avoid_: permission, auth state, `canEdit`

**Setup**: The one-time creation of the first **Owner** with the server's setup token, email, and password, possible only while no Owner exists; the Owner's display name comes from the email local part. _Avoid_: signup, registration, onboarding

**Admin surface**: The built-in set of pages under the admin path for **Setup**, login, password recovery, the **Dashboard**, and logout. _Avoid_: admin panel, backoffice, auth pages

**Dashboard**: The **Admin surface** view listing **Pages** and their stored **Placeholders**, searching Placeholders by id, and editing **Draft** content inline. _Avoid_: admin panel, console, CMS
