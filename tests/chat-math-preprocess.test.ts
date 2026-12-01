import { describe, expect, it } from "vitest";
import { preprocessLaTeX } from "@lobehub/streamdown";

describe("preprocessLaTeX", () => {
  // @lat: [[chat-math-rendering#Currency dollars are escaped before parsing]]
  it("escapes a dollar followed by an amount", () => {
    expect(preprocessLaTeX("pay $50, get $20")).toBe("pay \\$50, get \\$20");
    expect(preprocessLaTeX("costs $1,000 today")).toBe("costs \\$1,000 today");
  });

  it("leaves real inline math untouched", () => {
    expect(preprocessLaTeX("growth is $x^2$ per unit")).toBe(
      "growth is $x^2$ per unit",
    );
  });

  it("leaves letter-prefixed currency and shell variables alone", () => {
    // Measured gaps in the upstream heuristic: a `$` that follows a letter or
    // opens an identifier is not escaped, so these still become formulas.
    expect(preprocessLaTeX("R$ 86,05 e R$ 4.182")).toBe("R$ 86,05 e R$ 4.182");
    expect(preprocessLaTeX("$HOME and $PATH")).toBe("$HOME and $PATH");
  });

  // @lat: [[chat-math-rendering#Bracket delimiters are converted to dollars]]
  it("converts LaTeX bracket delimiters into the dollar form remark-math parses", () => {
    expect(preprocessLaTeX("\\[E = mc^2\\] and \\(x^2\\) inline")).toBe(
      "$$E = mc^2$$ and $x^2$ inline",
    );
  });

  it("leaves code spans and fenced blocks alone", () => {
    expect(preprocessLaTeX("`$HOME` code span")).toBe("`$HOME` code span");
    const fenced = "```\npay $50\n```";
    expect(preprocessLaTeX(fenced)).toBe(fenced);
  });
});
