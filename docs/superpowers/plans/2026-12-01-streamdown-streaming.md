# Streamdown for streaming replies, react-markdown for settled ones

Branch: `streamdown-streaming`, stacked on `render-math` (PR #1). Second of a two-PR stack.

## Why the split

Streamdown's block cache only pays off while text is still arriving, and its
per-block parsing breaks document-scoped markdown. Measured with the repo's own
fixture (`سلام، یادداشت[^1]` + `[^1]: English footnote`):

- every block is its own unified run with its own `footnoteById` / `footnoteOrder`
  state (`mdast-util-to-hast/lib/state.js:203-218`);
- a block holding `[^1]` but no definition falls back to literal `[^1]` text, so no
  `data-footnote-ref` element exists to carry an id or href;
- a block holding only `[^1]: …` has an empty `footnoteOrder`, so `footer.js`
  emits nothing and the definition's text disappears.

That breaks a documented, tested behaviour (`lat.md/rtl-chat`, test added in
67fde684). So Streamdown renders only the bubble that is still receiving tokens,
where partial markdown and `latexGuard` matter; react-markdown renders everything
settled, where one document tree resolves footnotes and reference links.

## Decisions

1. **Renderer switch** driven by `MessageRow`'s `streaming={isLast && isLoading}`:
   only the last bubble of an active turn streams. On the remote/SSH transport
   delta rendering is off, so the assistant bubble has no content during the turn
   and the settled renderer is the one that runs.
2. **One `components` map** (`MARKDOWN_COMPONENTS`) serves both renderers —
   Streamdown takes react-markdown's contract — so direction, links, media and
   code blocks behave identically on both paths.
3. **Block keys** move from document offsets to a hash of the fence's first
   non-empty line: Streamdown parses each block separately, so `node.position`
   restarts at zero per block and same-language fences would collide.
4. **katex bumps to `^0.18.10` with an override**: Streamdown requires
   `katex ^0.18.1` while `rehype-katex` declares `^0.16`, so without the override
   two copies are installed and the imported stylesheet would not match the
   renderer. 0.18.10 is outside the GHSA-238p-pmpm-9mq7 range.

## Files

| File                                             | Change                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `package.json` / lockfile                        | `@lobehub/streamdown`; `katex` bump + override                                                       |
| `AgentMarkdown.tsx`                              | `Streamdown` import, `streaming` prop, renderer switch, hoisted `MARKDOWN_COMPONENTS`, `codeBlockId` |
| `MessageRow.tsx`                                 | passes `streaming={isLast && isLoading}`                                                             |
| `AgentMarkdown.test.tsx`                         | math renders while streaming and survives the swap                                                   |
| `lat.md/chat-math-rendering.md`, `lat.md/lat.md` | streaming/settled sections                                                                           |

## Out of scope

- Relocating footnote definitions into referencing blocks to fix the streaming path.
- Smoothing presets or a user preference for reveal animation.

## Verification

`npm run typecheck`, `npm run lint`, `npm test`, `npx electron-vite build`, `lat check`.
