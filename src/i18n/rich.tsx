import { Fragment, type ReactNode } from "react";

/** Puts links or bold words into a sentence: rich("Agree to the {terms}.", { terms: <a>…</a> }). */
export function rich(text: string, parts: Record<string, ReactNode>): ReactNode {
  return text.split(/(\{\w+\})/).map((piece, i) => {
    const name = piece.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{name && name in parts ? parts[name] : piece}</Fragment>;
  });
}
