/**
 * Result returned by an individual preprocessor hook (`script`, `markup`, or `style`).
 *
 * @typedef {Object} Processed
 * @property {string} code - Transformed block source code.
 * @property {string | object} [map] - Optional source map for the transformed code.
 * @property {string[]} [dependencies] - Additional file paths to watch for Hot Module Replacement (HMR).
 * @property {Record<string, string | boolean | null | undefined>} [attributes] - Attribute updates for the enclosing tag; setting a key to `false`, `null`, or `undefined` removes it.
 */

/**
 * Context passed to a preprocessor hook (`script`, `markup`, or `style`).
 *
 * @typedef {Object} PreprocessorContext
 * @property {string} content - Inner source content of the block being processed.
 * @property {Record<string, string | boolean>} attributes - Parsed HTML attributes on the enclosing `<script>`, `<template>`, or `<style>` tag.
 * @property {string} markup - Full original `.ktb` source string.
 * @property {string} [filename] - File path of the `.ktb` component being processed.
 */

/**
 * Function signature for a single block preprocessor hook (`script`, `markup`, or `style`).
 *
 * @typedef {(context: PreprocessorContext) => Processed | void | Promise<Processed | void>} Preprocessor
 */

/**
 * Svelte-compatible preprocessor group defining optional hooks for `<script>`, `<template>` (`markup`), and `<style>`.
 *
 * @typedef {Object} PreprocessorGroup
 * @property {string} [name] - Optional identifier for debugging and error reporting.
 * @property {Preprocessor} [script] - Hook that transforms `<script>` blocks.
 * @property {Preprocessor} [markup] - Hook that transforms `<template>` blocks.
 * @property {Preprocessor} [style] - Hook that transforms `<style>` blocks inside `<template>`.
 */

const SCRIPT_REGEX = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/i
const TEMPLATE_REGEX = /<template(\s[^>]*)?>([\s\S]*?)<\/template>/i
const STYLE_REGEX = /<style(\s[^>]*)?>([\s\S]*?)<\/style>/i
const ATTR_REGEX = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g

/**
 * Options for the `preprocess()` runner.
 *
 * @typedef {Object} PreprocessOptions
 * @property {string} [filename] - File path of the component being processed (used for source maps and error messages).
 */

/**
 * Final output returned by `preprocess()`.
 *
 * @typedef {Object} PreprocessResult
 * @property {string} code - Reassembled `.ktb` source string with all preprocessor transforms applied.
 * @property {string[]} dependencies - Deduplicated list of external file paths to watch for HMR.
 */

/**
 * Extracts `<script>`, `<template>`, and `<style>` (nested inside `<template>`),
 * runs Svelte-compatible preprocessors (`{ script, markup, style }`),
 * and reassembles the `.ktb` string with `<style>` at the end of `<template>`.
 *
 * @param {string} source - Raw `.ktb` component source string.
 * @param {PreprocessorGroup | PreprocessorGroup[]} [preprocessors=[]] - Single preprocessor group or array of groups to execute sequentially.
 * @param {PreprocessOptions} [options={}] - Preprocessing options such as `filename`.
 * @returns {Promise<PreprocessResult>} The transformed `.ktb` source and any collected watch dependencies.
 */
export async function preprocess(source, preprocessors = [], options = {}) {
    preprocessors = (Array.isArray(preprocessors) ? preprocessors : [preprocessors]).filter(Boolean)

    if (preprocessors.length > 0) {
        const context = { markup: source, filename: options.filename }
        const dependencies = []

        const { script, template, style } = extractBlocks(source)
        await preprocessBlock('script', script, preprocessors, context, dependencies)
        await preprocessBlock('markup', template, preprocessors, context, dependencies)
        await preprocessBlock('style', style, preprocessors, context, dependencies)
        const code = assembleBlocks({ script, template, style })

        return { code, dependencies: [...new Set(dependencies)] }
    }

    return { code: source, dependencies: [] }
}

async function preprocessBlock(blockType, block, preprocessors, context, dependencies) {
    if (!block) return

    for (const preprocessor of preprocessors) {
        if (typeof preprocessor[blockType] !== 'function') continue

        const response = await preprocessor[blockType]({
            content: block.content,
            attributes: block.attributes,
            ...context
        })

        if (!response) continue
        block.content = response.code
        block.attributes = updateAttributes(block.attributes, response.attributes)
        if (response.dependencies) dependencies.push(...response.dependencies)
    }
}

function extractBlocks(source) {
    const scriptMatch = source.match(SCRIPT_REGEX)
    const templateMatch = source.match(TEMPLATE_REGEX)

    const script = scriptMatch
        ? { attributes: parseAttributes(scriptMatch[1] ?? ''), content: scriptMatch[2] }
        : null

    let template = null
    let style = null

    if (templateMatch) {
        let templateContent = templateMatch[2]
        const styleMatch = templateContent.match(STYLE_REGEX)

        if (styleMatch) {
            templateContent = templateContent.replace(styleMatch[0], '')
            style = {
                attributes: parseAttributes(styleMatch[1] ?? ''),
                content: styleMatch[2]
            }
        }

        template = {
            attributes: parseAttributes(templateMatch[1] ?? ''),
            content: templateContent
        }
    }

    return { script, template, style }
}

function assembleBlocks({ script, template, style }) {
    const parts = []

    if (script) {
        parts.push(`<script${serializeAttributes(script.attributes)}>${script.content}</script>`)
    }

    if (template) {
        const renderedStyle = style
            ? `<style${serializeAttributes(style.attributes)}>${style.content}</style>`
            : ''

        const body = renderedStyle
            ? `${template.content.trimEnd()}\n${renderedStyle}\n`
            : template.content

        parts.push(`<template${serializeAttributes(template.attributes)}>${body}</template>`)
    }

    return parts.join('\n\n')
}

function parseAttributes(rawAttrs) {
    const attrs = {}

    for (const match of rawAttrs.matchAll(ATTR_REGEX)) {
        const [, name, doubleQuoted, singleQuoted, unquoted] = match
        attrs[name] = doubleQuoted ?? singleQuoted ?? unquoted ?? true
    }

    return attrs
}

function updateAttributes(original, patch) {
    if (!patch) return original
    const merged = { ...original }
    for (const [key, val] of Object.entries(patch)) {
        if (val === false || val === null || val === undefined) {
            delete merged[key]
        } else {
            merged[key] = val
        }
    }
    return merged
}

function serializeAttributes(attrs) {
    const entries = Object.entries(attrs)
    if (entries.length === 0) return ''

    const parts = entries.map(([key, val]) =>
        val === true ? key : `${key}="${String(val).replaceAll('"', '&quot;')}"`
    )

    return ` ${parts.join(' ')}`
}
