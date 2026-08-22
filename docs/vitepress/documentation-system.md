# Documentation System

::: info
VitePress builds the site. TypeDoc, sveld, and rustdoc generate API reference material that VitePress can include or link to.
:::

touchgrass uses VitePress as the documentation site. Handwritten Markdown lives in `docs/vitepress/`, and generated API documentation is written under `docs/vitepress/api/`.

## Tools

| Tool | Purpose | Output |
| --- | --- | --- |
| VitePress | Builds the documentation website from Markdown. | `docs/vitepress/.vitepress/dist/` |
| TypeDoc | Generates TypeScript API documentation from exported symbols. | `docs/vitepress/api/typescript/` |
| sveld | Planned Svelte component API documentation. | `docs/vitepress/api/svelte/` |
| rustdoc | Planned Rust API documentation. | Separate Rust HTML docs linked from VitePress. |

## Current Flow

Handwritten documentation is read directly by VitePress:

```text
docs/vitepress/**/*.md
        |
        v
     VitePress
        |
        v
static documentation site
```

TypeScript API documentation is generated before VitePress starts or builds:

```text
src/core/time/index.ts
src/app/modules/workday/index.ts
        |
        v
      TypeDoc
        |
        v
docs/vitepress/api/typescript/
        |
        v
     VitePress
```

## Commands

Generate TypeScript API documentation:

```bash
npm run docs:typescript
```

Start the documentation site:

```bash
npm run docs:dev
```

Build the documentation site:

```bash
npm run docs:build
```

Preview the built documentation site:

```bash
npm run docs:preview
```

`docs:dev` and `docs:build` run TypeDoc first, then run VitePress.

## Generated Content

The TypeScript API docs are generated from public barrel files:

- `src/core/time/index.ts`
- `src/app/modules/workday/index.ts`

These files define what TypeDoc treats as public TypeScript API. Add exports there only when a symbol should appear in the generated API reference.

## Static Rust Docs

Rustdoc generates a complete HTML site with its own CSS, JavaScript, search index, source pages, and links between pages. VitePress should serve that output as static files instead of processing it as Markdown documentation.

That is why copied rustdoc output belongs under:

```text
docs/vitepress/public/api/rust/
```

VitePress copies files from `public/` directly into the built site. A file such as:

```text
docs/vitepress/public/api/rust/touchgrass_lib/index.html
```

is served at:

```text
/api/rust/touchgrass_lib/index.html
```

Do not put rustdoc output directly under `docs/vitepress/api/rust/`. That directory is part of the VitePress source tree and is better suited to Markdown that VitePress should process, such as TypeDoc output.

## Planned API Docs

sveld should only be added when Svelte components become reusable enough to document as component APIs. View-only implementation details should stay in handwritten docs or remain undocumented.

rustdoc should stay separate from VitePress output. VitePress can link to the generated Rust HTML docs once the Rust side has enough public API to justify it.

## Boundaries

Handwritten docs explain concepts, architecture, setup, and workflows.

Generated docs describe API surfaces:

- TypeDoc documents exported TypeScript symbols.
- sveld can document Svelte component props, events, and slots.
- rustdoc documents Rust crates, modules, types, and functions.

Do not use generated docs as a substitute for explaining architectural decisions.

## Further Reading

- [VitePress documentation](https://vitepress.dev/)
- [TypeDoc documentation](https://typedoc.org/)
- [typedoc-plugin-markdown documentation](https://typedoc-plugin-markdown.org/)
- [sveld documentation](https://github.com/carbon-design-system/sveld)
- [rustdoc book](https://doc.rust-lang.org/stable/rustdoc/)
- [Cargo `doc` command](https://doc.rust-lang.org/cargo/commands/cargo-doc.html)
