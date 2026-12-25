# @cybertechmind/md2slides-react

md2slides' slide studio as a React component. Write slides in Markdown, or edit them directly on
the slides, with the customizer, slide strip, layout gallery, syntax reference and presenter.
The studio follows your app's light or dark theme and its shadcn colours. The slides keep their
own look, set in the deck's front matter.

```bash
npm i @cybertechmind/md2slides-react @tanstack/react-query
```

```tsx
import { SlideStudio } from "@cybertechmind/md2slides-react";
import "@cybertechmind/md2slides-react/styles.css";

export function DeckEditor({ markdown, save }: { markdown: string; save: (md: string) => void }) {
  return (
    <div style={{ height: 720 }}>
      <SlideStudio value={markdown} onChange={save} />
    </div>
  );
}
```



| Prop | What it does |
|---|---|
| `value`, `onChange` | The deck's Markdown. Your app owns it, and edits come back through `onChange`. |
| `readOnly` | Shows the slides and Present. No editing. |
| `editMode`, `defaultEditMode`, `onEditModeChange` | `"markdown"` puts the source beside live slides. `"slides"` edits on the slides: click any text to type over it, or a block to colour, size, move or restyle it. "Edit in Markdown" goes back to the source. |
| `theme` | `"inherit"` (default) follows a `.dark` class on your page and uses your shadcn tokens (`--background`, `--primary`…) when you define them. Also `"light"`, `"dark"` or `"system"`. |
| `onShare`, `shareBaseUrl` | Share gets an md2slides player link. The deck travels in the link's `#` fragment, so nothing is uploaded. By default the link is copied to the clipboard. |
| `exportFormats`, `onExport` | Export offers PDF (print), Markdown, and "More on md2slides" (offline HTML presenter, PowerPoint). Return `true` from `onExport` to handle a format yourself. |
| `toaster` | The studio's toasts (default on). Turn it off if your page already renders a sonner `<Toaster>`. |
| `sourceRef` | Points at the Markdown textarea while it has focus, for example so live co-editing can keep the caret in place. |
| `ref`, `onReady` | `present(from?)` and `shareLink()`. |

`setWasmUrl(url)` serves the engine's WebAssembly from another URL. By default your bundler serves
the copy that ships in `dist/`.

## Architecture diagrams on their own

The same diagrams as in ` ```arch ` blocks on slides, for any page. This entry leaves out the slide engine.

```tsx
import { ArchDiagram, ArchEditor } from "@cybertechmind/md2slides-react/diagram";
import "@cybertechmind/md2slides-react/styles.css";

<ArchDiagram code={`User => Next.js: HTTPS\nNext.js -> Postgres`} />

<div style={{ height: 560 }}>
  <ArchEditor value={text} onChange={setText} />
</div>
```

`ArchDiagram` draws the text. `ArchEditor` puts coloured text beside the diagram, or only the diagram with
`readOnly`. Both take `theme` and `accent`.

## Notes

- **One studio per page.** md2slides' editor state is shared by the page.
- **CSP.** The engine is WebAssembly, so `script-src` needs `'wasm-unsafe-eval'`. Nothing loads from
  a CDN: icons, KaTeX and Mermaid are bundled.
  - Custom HTML layouts use Tailwind CSS generated at build time, inside an iframe that runs no
    scripts.
  - Mermaid SVG and KaTeX output go through DOMPurify.
  - Fonts ship as files, so `font-src 'self'` is enough.
  - Images in decks need `img-src` to allow their hosts.
- **Styles are scoped.** Tailwind's preflight and the studio's utilities apply only inside
  `.m2s-root`, using CSS `@scope`, so your page's styles are untouched.
- **Vite dev server.** Add `optimizeDeps: { exclude: ["@cybertechmind/md2slides-react", "@cybertechmind/md2slides-react/diagram"] }` so the `.wasm` and font
  URLs resolve. Production builds need nothing extra.

## Building

The package is built from the app's own sources (`src/`), like the VS Code extension. A few app
modules are swapped for package versions in `src/stubs/`: no GitHub, sign-in, AI or CDN loads.

```bash
npm run react:build        # packages/react/dist
cd packages/react && npm pack
```

Publishing: push to `main`. The workflow releases the package when it changed, with npm provenance
(see `docs/publishing.md`).
