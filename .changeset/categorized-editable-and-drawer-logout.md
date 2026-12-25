---
"@raurus/core-ui": minor
"@raurus/react": minor
---

Add a **Log out** item to the Drawer options menu that posts to `${dashboardUrl}/logout`. Add categorized `RaurusEditableText`, `RaurusEditableLink`, and `RaurusEditableImage` React components: text supports `as` for paragraphs/headings with string or plain inline children, links take string children and `href`, and images take `src`, `alt`, and all image element props. Styling now lives on the editable component in the examples, and stored text Placeholder server rendering preserves editable component props such as `className`.
