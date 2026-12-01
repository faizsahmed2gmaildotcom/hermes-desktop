# Chat math rendering: Streamdown while streaming, react-markdown when settled

Status: implemented on `render-math-2`. Supersedes the abandoned `render-math` proof of concept (remark-math + rehype-katex directly on react-markdown).

## Why hybrid

Streamdown's block cache only helps while text grows, and its per-block parsing breaks
document-scoped markdown. Measured on the repo's own fixture
(`سلام، یادداشت[^1]` + `[^1]: English footnote`):

- every block is its own unified run, with its own `footnoteById` / `footnoteOrder`
  state (`mdast-util-to-hast/lib/state.js:203-218`);
- a block holding `[^1]` but no definition falls back to literal `[^1]` text, so no
  `data-footnote-ref` element exists to carry an id or href;
- a block holding only `[^1]: …` has an empty `footnoteOrder`, so `footer.js` emits
  nothing and the definition's text disappears entirely.

That breaks a documented, tested behaviour (`lat.md/rtl-chat`, test added in 67fde684).
Keeping the pair in one lexed block restores it (verified), but relocating definitions
is a heuristic over model output whose failure mode is dropped text.

So: Streamdown renders the bubble that is still receiving tokens, where partial markdown
and `latexGuard` matter; react-markdown renders everything settled, where a single
document tree resolves footnotes and reference links exactly as before.

## Decisions

1. **Renderer switch** driven by `MessageRow`'s `streaming={isLast && isLoading}`:
   only the last bubble of an active turn streams.
2. **Shared pipeline** for both paths: `remark-gfm`, `remark-math`, `rehype-katex`,
   `katex/dist/katex.min.css`, one `components` map.
3. **`$$` only**: `remark-math` runs with `singleDollarTextMath: false`, so a lone
   `$` never opens a formula. Prices, `$HOME` and `$x^2$` stay text with no escape
   pass and no currency heuristic; the trade is that `$…$` inline maths and
   `\(…\)`/`\[…\]` delimiters are not rendered.
4. **latexGuard while streaming only**: Streamdown's own prop. The settled path has
   no guard — a final message that ends mid-formula shows KaTeX's error span.
5. **One katex copy**: `katex@^0.18.10` as a direct dependency (its CSS is imported
   here) plus `overrides: { "katex": "^0.18.10" }`, because `rehype-katex` declares
   `^0.16` and would otherwise nest a second copy. 0.18.10 is outside the
   GHSA-238p-pmpm-9mq7 range; `npm audit` reports no katex advisory.
6. **Block expansion keys** use a hash of the fence's first non-empty line, so they stay
   stable across the renderer swap and across Streamdown's block-relative offsets.
7. One pipeline for every surface, including `Discover`'s documentation pane; the
   cross-block limitation is documented rather than worked around.

## Files

| File                                             | Change                                                                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `package.json` / lockfile                        | `@lobehub/streamdown`, `katex`, `remark-math`, `rehype-katex`, katex override                                 |
| `AgentMarkdown.tsx`                              | `streaming` prop, renderer switch, `$$`-only remark config, hoisted `MARKDOWN_COMPONENTS`, `codeBlockId` hash |
| `MessageRow.tsx`                                 | passes `streaming={isLast && isLoading}`                                                                      |
| `main.css`                                       | `.chat-markdown .katex-display` scroll rule                                                                   |
| `AgentMarkdown.test.tsx`                         | math cases on both paths                                                                                      |
| `lat.md/chat-math-rendering.md`, `lat.md/lat.md` | concept + index entry                                                                                         |

## Out of scope

- `$…$` inline maths, and `\(…\)`/`\[…\]` delimiters: not rendered, by design.
- Relocating footnote definitions into referencing blocks to fix the streaming path.
- Any user preference to disable math rendering.

## Verification

`npm run typecheck`, `npm run lint`, `npm test`, `npx electron-vite build`, `lat check`,
plus a dev-run visual check of a streamed and a settled reply.
