# Chat math rendering

Agent messages typeset `$$…$$` TeX through KaTeX — block-scoped while the message streams, document-scoped once it settles — and a lone `$` is never maths.

[[src/renderer/src/components/AgentMarkdown.tsx]] picks the renderer from its `streaming` prop and gives both the same pipeline: `remark-gfm`, `remark-math` with `singleDollarTextMath: false`, `rehype-katex`, `katex/dist/katex.min.css`, and one shared `components` map covering direction, links, media and code blocks.

## Streaming text renders per block

While a message is arriving, Streamdown lexes its top-level blocks, memoises the settled ones and re-parses only the open tail, so a commit costs the tail rather than the message.

Its `latexGuard` holds the last frame whose trailing formula can render, so an unclosed `$$…` never flashes raw source or a KaTeX error, and `smoothing="realtime"` keeps the commit interval at its lowest. The cost is structural: each block is its own document, so GFM footnotes and reference-style links whose definition sits in another block stay literal mid-stream.

## Settled text renders as one document

Once the message is complete, react-markdown parses it as a single tree, which resolves document-scoped constructs — footnotes keep their definition IDs and return-link attributes, reference links resolve.

[[src/renderer/src/screens/Chat/MessageRow.tsx]] decides the switch with `streaming={isLast && isLoading}`, so only the bubble still receiving tokens streams; earlier rows, user messages and the Discover pane always render as one document.

## Double-dollar math renders through KaTeX

`$$` is both a block and an inline delimiter: a fence on its own lines renders centred display maths, a single-line `$$…$$` renders inline at text size.

`remark-math` tokenises inside micromark, so it sees the raw source before CommonMark escape processing and backslashes inside a recognised formula reach KaTeX intact. A fence becomes a block `math` node that rehype-katex renders as `.katex-display`; a single-line `$$…$$` becomes `inlineMath`, which micromark does not treat as display, so it renders a `.katex` span inside the paragraph.

## Single dollar signs stay literal

`singleDollarTextMath: false` removes the single-`$` opener from the tokenizer, so `$…$` never becomes a formula.

Prices (`$50`, `R$ 86,05`), shell variables (`$HOME`) and single-dollar formulas (`$x^2$`) therefore stay text with no escape pass and no currency heuristic — the ambiguity is removed at the tokenizer instead. The cost is that `$…$` inline maths and `\(…\)`/`\[…\]` delimiters are not rendered at all.

## Display math scrolls inside the bubble

KaTeX sizes display math to its content, so a wide matrix would stretch the transcript; the bubble scrolls it instead.

`.chat-markdown .katex-display` sets `overflow-x: auto` with `overflow-y: hidden`. Wrapping is not an option: KaTeX cannot reflow `pmatrix`-style rows.
