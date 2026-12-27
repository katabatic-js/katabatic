import { print } from 'esrap'
import { parse } from './parser/index.js'
import { analyse } from './analyse/index.js'
import { transform } from './transform/index.js'
import { transform as transformStatic } from './transform/static/index.js'

export * from './preprocess.js'

/**
 * Compilation options and component metadata passed to `compile()`.
 *
 * @typedef {Object} CompileContext
 * @property {string} [customElementName] - Custom element tag name (e.g. `'my-card-a1b2c3'`) used if `customElements.define()` is not explicitly called.
 * @property {string} [customElementClassName] - Fallback PascalCase class name if no exported `HTMLElement` subclass is named.
 * @property {string} [hash] - Unique module hash used for scoping `<style>` rules and HMR IDs.
 * @property {boolean} [hot=false] - Whether to emit Hot Module Replacement (HMR) metadata/hooks.
 */

/**
 * Output object returned by `compile()`, merging the input `CompileContext` with the generated code.
 *
 * @typedef {CompileContext & {
 *   code: string,
 *   map?: string | object
 * }} CompileResult
 */

/**
 * Compiles a preprocessed `.ktb` single-file component string into a JavaScript module
 * powered by `@katabatic/runtime`.
 *
 * Parses the `.ktb` source into an AST, analyzes reactivity and static subtrees,
 * applies either the static or reactive DOM transform, and prints the resulting JS code.
 *
 * @param {string} source - Preprocessed `.ktb` source string (`<script>` + `<template>`).
 * @param {CompileContext} [context={}] - Component metadata and compilation flags.
 * @returns {CompileResult} The generated JavaScript module (`code`, optional `map`) merged with `context`.
 */
export function compile(source, context) {
    const ast = parse(source)
    const analysis = analyse(ast)

    const result = analysis.isStatic
        ? transformStatic(ast, analysis, context)
        : transform(ast, analysis, context)

    return {
        ...context,
        ...print(result)
    }
}
