"use client";

/**
 * AnimateBox.dev — Probe Caret (React)
 * https://animatebox.dev
 *
 * Thin client wrapper around createProbeCaret. Children must include
 * elements marked with data-line.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

import { useEffect, useRef } from "react";
import { createProbeCaret } from "./probe-caret.js";
import "./ProbeCaret.css";

/**
 * @param {{
 *   children?: import("react").ReactNode,
 *   letter?: number,
 *   shuffle?: number,
 *   guesses?: number,
 *   fade?: number,
 *   stagger?: number,
 *   blink?: number,
 *   blinks?: number,
 *   glyphs?: string,
 *   seed?: number | null,
 *   autoplay?: boolean,
 *   replayOnClick?: boolean,
 *   color?: string | null,
 *   guessColor?: string | null,
 *   className?: string,
 *   as?: keyof HTMLElementTagNameMap,
 * }} props
 */
export function ProbeCaret({
  children,
  letter = 0.035,
  shuffle = 0.05,
  guesses = 3,
  fade = 4,
  stagger = 0.18,
  blink = 0.25,
  blinks = 2,
  glyphs,
  seed = null,
  autoplay = true,
  replayOnClick = true,
  color = null,
  guessColor = null,
  className = "",
  as: Tag = "div",
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const instance = createProbeCaret(root, {
      letter,
      shuffle,
      guesses,
      fade,
      stagger,
      blink,
      blinks,
      glyphs,
      seed,
      autoplay,
      replayOnClick,
      color,
      guessColor,
    });

    return () => instance.destroy();
  }, [
    letter,
    shuffle,
    guesses,
    fade,
    stagger,
    blink,
    blinks,
    glyphs,
    seed,
    autoplay,
    replayOnClick,
    color,
    guessColor,
    children,
  ]);

  return (
    <Tag
      ref={rootRef}
      className={`ab-probe-caret ${className}`.trim()}
      data-animatebox="probe-caret"
      data-ab-brand="AnimateBox.dev"
    >
      {children}
    </Tag>
  );
}

export default ProbeCaret;
