# Chat math rendering

Agent messages typeset `$…$` and `$$…$$` TeX through KaTeX: a streaming renderer while the text grows, a document renderer once it is settled.

[[src/renderer/src/components/AgentMarkdown.tsx]] picks the renderer from its `streaming` prop and gives both the same pipeline — `remark-gfm`, `remark-math`, `rehype-katex`, `katex/dist/katex.min.css`, and one shared `components` map covering direction, links, media and code blocks. Text passes through `preprocessLaTeX` first, so model output is normalised before either parser sees it.

## Streaming text renders per block

While a message is still arriving, Streamdown lexes its top-level blocks, memoises the settled ones and re-parses only the open tail, so the cost of a commit tracks the tail rather than the message.

`latexGuard` holds the last frame whose trailing formula can render, so an unclosed `$$…` never flashes raw source or a KaTeX error; `smoothing="realtime"` keeps the commit interval at its lowest. The trade-off is structural: each block is parsed as its own document, so GFM footnotes and reference-style links whose definition sits in another block stay literal until the message settles.

## Settled text renders as one document

Once the message is complete, react-markdown parses it as a single tree, which is what resolves document-scoped constructs — footnotes keep their definition IDs and return-link attributes, reference links resolve.

[[src/renderer/src/screens/Chat/MessageRow.tsx]] decides the switch with `streaming={isLast && isLoading}`, so only the bubble still receiving tokens streams; every earlier row and every user message renders as one document. The settled path holds the last renderable frame through `isLastFormulaRenderable`, mirroring `latexGuard` for a message whose final text still ends mid-formula.

## Currency dollars are escaped before parsing

`preprocessLaTeX` escapes a `$` that is followed by an amount, so `pay $50, get $20` and `costs $1,000` render as prose while `$x^2$` still typesets.

The guard is a heuristic with known gaps: a `$` after a letter or opening an identifier is not escaped, so `R$ 86,05 e R$ 4.182` and `$HOME and $PATH` become formulas. Code spans and fenced blocks are untouched.

## Bracket delimiters are converted to dollars

Models also emit LaTeX with bracket delimiters, which `remark-math` does not parse; `preprocessLaTeX` converts `\[…\]` to a `$$…$$` block and `\(…\)` to `$…$` before rendering.

## Display math scrolls inside the bubble

KaTeX sizes display math to its content, so a wide matrix would stretch the transcript; the bubble scrolls it instead.

`.chat-markdown .katex-display` sets `overflow-x: auto` with `overflow-y: hidden`. Wrapping is not an option: KaTeX cannot reflow `pmatrix`-style rows.
