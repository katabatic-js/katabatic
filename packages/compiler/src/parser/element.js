import { parseAttributes } from './attributes.js'
import { parseIfBlock } from './if-block.js'
import { parseEachBlock } from './each-block.js'
import { parseExpressionTag } from './expression.js'
import { Parser } from './parser.js'
import { parseScript } from './script.js'
import { parseStyle } from './style.js'
import { TokenTypes } from './tokentype.js'

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseElement(p) {
    const start = p.pos
    p.expectToken([TokenTypes.lte])
    p.expectToken([TokenTypes.name])
    const name = p.value
    const type = name === 'slot' ? 'SlotElement' : name.includes('-') ? 'CustomElement' : 'Element'
    const attributes = parseAttributes(p)
    p.expectToken([TokenTypes.gte, TokenTypes.slashGte])

    if (p.type === TokenTypes.gte) {
        const fragment = parseFragment(p)

        p.expectToken([TokenTypes.lteSlash])
        p.expectToken([TokenTypes.name])
        const closeNameToken = p.token()
        p.skipWhitespaces()
        p.expectToken([TokenTypes.gte])

        if (name !== closeNameToken.value) {
            p.raise(
                `Expected closing tag </${name}>, found </${closeNameToken.value}>`,
                closeNameToken
            )
        }

        return p.node({ type, name, attributes, fragment }, start)
    }
    return p.node({ type, name, attributes, fragment: { type: 'Fragment', nodes: [] } }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseComment(p) {
    const start = p.pos
    p.expectToken([TokenTypes.lteExclHyph2])
    p.expectToken([TokenTypes.commentText])
    const data = p.value
    p.expectToken([TokenTypes.hyph2Gte])

    return p.node({ type: 'Comment', data }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseFragment(p, allowScript = false, allowStyle = false) {
    const start = p.pos
    const nodes = []

    p.skipWhitespaces()
    while (!p.peakToken([TokenTypes.lteSlash, TokenTypes.braceLSlash, TokenTypes.braceLColumn])) {
        const punctToken = p.peakToken([
            TokenTypes.lteExclHyph2,
            TokenTypes.lte,
            TokenTypes.braceLHash,
            TokenTypes.braceL
        ])
        const nameToken = p.peakToken([TokenTypes.name], punctToken)

        switch (punctToken?.type) {
            case TokenTypes.lte:
                if (nameToken?.value === 'script') {
                    if (!allowScript) p.raise(`Unexpected tag <script>`, nameToken)

                    nodes.push(parseScript(p))
                    break
                }
                if (nameToken?.value === 'style') {
                    if (!allowStyle) p.raise(`Unexpected tag <style>`, nameToken)

                    nodes.push(parseStyle(p))
                    break
                }

                nodes.push(parseElement(p))
                break
            case TokenTypes.lteExclHyph2:
                nodes.push(parseComment(p))
                break
            case TokenTypes.braceLHash:
                if (nameToken?.value === 'if') {
                    nodes.push(parseIfBlock(p))
                    break
                }
                if (nameToken?.value === 'each') {
                    nodes.push(parseEachBlock(p))
                    break
                }
                p.raise(
                    `Unexpected block {#${nameToken?.value ?? ''}}, expected {#if} or {#each}`,
                    nameToken
                )
            case TokenTypes.braceL:
                nodes.push(parseExpressionTag(p))
                break
            default:
                nodes.push(parseText(p))
                break
        }
        p.skipWhitespaces()
    }

    return p.node({ type: 'Fragment', nodes }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
function parseText(p) {
    const previousToken = p.token()
    p.expectToken([TokenTypes.text])
    let data = p.value

    if (previousToken.type === TokenTypes.braceR) {
        // add back skipped whitespaces if the previous sibling is an expressionTag
        data = p.input.substring(previousToken.end, p.start) + data
    }

    if (!p.peakToken([TokenTypes.braceL])) {
        // remove trailing spaces if next sibling is not an expressionTag
        data = data.trimEnd()
    }

    return p.node({ type: 'Text', data }, p.start)
}
