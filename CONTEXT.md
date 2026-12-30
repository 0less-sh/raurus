# Raurus

Framework-agnostic visual editing library built with UI SDK Web Components. Raurus renders editable HTML elements, tracks selection and editing state, keeps a per-page placeholder store that consumers read and upsert, separates owner drafts from published page content, and supports **Browser editing** in the browser without a server.

## Language

### Page content

**Page**: A site page holding a **Draft** and a **Published page** of **Placeholders**, keyed by its canonical Page id resolved through **Page paths** from its browser-facing pathname and app-resolved locale. Query strings, hashes, and trailing slashes do not distinguish Pages. _Avoid_: route, document, screen

**Page paths**: The shared policy mapping a browser-facing pathname and app-resolved locale to a **Page**'s canonical id and back to a public pathname, including any deployment base path or localized path spelling. Apps own locale detection, routing, redirects, and content translation; Raurus applies the policy consistently on server, client, and **Browser editing** boundaries. _Avoid_: router, locale detector, URL translator

**Placeholder**: A piece of page content addressed by a stable, page-local `id`, with text, image (including alt text), or link content. Each **Page** stores a **Draft** and a **Published page** value for it, keyed by `id`. Changing the `id` addresses a different Placeholder. Changing an **Editable field**'s target tag/type keeps the stored value under the same `id`; only content compatible with the target renders (for example, link `href` only on `a` and image content only on `img`). _Avoid_: field, slot, editable content

**Authored content**: The default content written in an **Editable field**'s markup for a **Placeholder** that has no stored value in the copy being rendered — the **Published page** outside **Edit mode** or the **Draft** inside it. _Avoid_: default content, fallback content

**Asset**: A server-stored uploaded image that an image **Placeholder** references by URL; browser-stored images are **Browser assets**. _Avoid_: upload, file, media

### Editing

**Provider**: The `<raurus-provider>` element that owns **Edit mode**, **Selection**, **Editing**, and the **Placeholder store** for the page content it wraps. _Avoid_: context, root, state holder

**Placeholder store**: The **Provider**'s map from **Placeholder** id to the content it currently renders, seeded from the page's **Published page** values or **Authored content** and swapped to the **Draft** while in **Edit mode**. _Avoid_: cache, registry, state store

**Editable field**: A `<raurus-editable>` element whose first HTML child (`div`, `span`, `blockquote`, `h1`–`h6`, `p`, `a`, `img`) renders its **Placeholder**; the child's tag decides whether the Placeholder holds text, link, or image content. Double-clicking an Editable field in view mode enters **Edit mode** without selecting or editing it. _Avoid_: editable component, editable element, wrapper

**Edit mode**: Whether **Placeholders** respond to **Selection** and **Editing** and the **Page** shows its **Draft** instead of its **Published page**. Requires **Edit capability**; entered through the **Launcher**, by double-clicking an **Editable field** in view mode, or through a controlled `enable-edit` embed, and toggled through `setEditMode` only when that attribute is absent. Escape exits Edit mode while keeping the owner session and returns the **Launcher**; an open **Drawer** menu closes first. _Avoid_: editing state, design mode, authoring

**Selection**: The single **Placeholder** currently marked in **Edit mode**, if any. Selecting happens on the first click and does not focus or edit the placeholder. _Avoid_: active, focus, hover

**Editing**: The single **Placeholder** currently made editable in **Edit mode**, entered on a click while selected. Its bound element becomes `contentEditable` and receives focus until blur or deselection. _Avoid_: focus, active, open

**Capture**: The first read of an **Editable field**'s **Authored content** into the **Placeholder store** when no stored content exists. A Capture is not a user edit and must not trigger a **Save**, mark the **Draft** dirty, change save status, or reach the network. _Avoid_: hydration, sync, initial save

**IdTooltip**: The overlay showing the `id` of the hovered, selected, or edited **Placeholder** in **Edit mode**. _Avoid_: badge, label, tooltip

**Drawer**: The mirror editor overlay shown in **Edit mode** for the selected **Placeholder**, with an autosaving form derived from its content type, **Publish**, **Drawer position mode** and **Raurus UI theme** controls, plus **Dashboard** and logout controls when an **Admin surface** exists. _Avoid_: panel, inspector, modal

**Drawer position mode**: Whether the **Drawer** positions itself automatically near the selected **Editable field** (**auto**, the default) or is docked, dragged, and resized by the viewer (**draggable**), with mode, pinned position, and size remembered across edit sessions and **Pages**. _Avoid_: drawer layout, stick mode, panel mode

**Launcher**: The floating on-page control shown while the viewer has **Edit capability** and **Edit mode** is off; it cues when a saved **Draft** differs from the **Published page**, and pressing it enters **Edit mode** and reveals the **Drawer**. _Avoid_: toolbar, button, FAB

**Mirror editing**: Bidirectional synchronization between an **Editable field** and the **Drawer** form, updating both the **Placeholder store** and the rendered element. _Avoid_: two-way binding, linking

### Draft and publish

**Draft**: The editable copy of a **Page**'s **Placeholders**, changed in **Edit mode** or the **Dashboard** and never rendered as the page outside **Edit mode**. _Avoid_: working copy, unpublished version, staging

**Published page**: The copy of a **Page**'s **Placeholders** shown outside **Edit mode** and replaced as a whole by **Publish**; server-backed Published pages also carry a revision. _Avoid_: published snapshot, live version, public copy

**Save**: Writing **Placeholder** changes to the **Draft**; edits in **Edit mode** autosave and saved changes stay out of the **Published page** until **Publish**. _Avoid_: commit, apply, sync

**Publish**: The explicit act that replaces a **Page**'s **Published page** with its current **Draft** when they differ; server-backed publishing records a new revision. Publishing when **Draft** equals the **Published page** (including both empty) is a no-op that writes nothing and reports nothing published. _Avoid_: save, deploy, release, go live

**Page snapshot**: The server-loaded initial value for a **Page**: its **Published page** **Placeholders** plus the viewer's **Edit capability** and an owner-only unpublished-Draft hint, used to start the **Provider** without a client fetch. _Avoid_: initial data, loader data, SSR state

### Themes

**Raurus UI theme**: The light or dark appearance of Raurus-owned interface surfaces (**Launcher**, **Drawer**, **Admin surface**, **Dashboard**), persisted separately from the host app's theme and never changing it. _Avoid_: app theme, site theme, dark mode

**Site theme**: The host application's own light or dark appearance, controlled by its own switcher, document classes, and storage; Raurus UI theme changes never alter it. _Avoid_: Raurus UI theme, Raurus theme

### Browser editing

**Browser editing**: Editing **Placeholders** in a browser with no `@raurus/server` runtime, persisting **Browser content** in browser storage, and displaying **Browser assets** through runtime object URLs. **Browser editing** models both **Draft** and **Published page** values for a **Page** and has no **Owner** or **Admin surface**. _Avoid_: local editing, serverless, offline mode, local mode

**Browser content**: The **Draft** and **Published page** **Placeholder** values stored for a **Page** in browser storage by **Browser editing**, scoped per browser and origin. _Avoid_: local content, local data, browser cache

**Browser asset**: An image Blob stored in browser storage under a stable browser asset id for an image **Placeholder** during **Browser editing**; its object URL is a runtime handle, not persisted identity. _Avoid_: local asset, local upload, blob asset

### Owner and admin

**Owner**: The single account that can enter **Edit mode** and use the **Admin surface** in server-backed editing. Created once by **Setup**; there is no public signup. **Browser editing** has no **Owner**. _Avoid_: admin, user, editor, author

**Edit capability**: Whether the current viewer may enter **Edit mode** and change the **Draft**; granted by an **Owner** session in server-backed editing or set by the **Browser editing** integration. _Avoid_: permission, auth state, `canEdit`

**Setup**: The one-time creation of the first **Owner** with the server's setup token, email, and password, possible only while no Owner exists; the Owner's display name comes from the email local part. _Avoid_: signup, registration, onboarding

**Admin surface**: The built-in set of pages under the admin path for **Setup**, login, password recovery, the **Dashboard**, and logout. _Avoid_: admin panel, backoffice, auth pages

**Dashboard**: The **Admin surface** view listing **Pages** and their stored **Placeholders**, searching Placeholders by id, and editing **Draft** content inline. _Avoid_: admin panel, console, CMS
