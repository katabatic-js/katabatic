import { parseExpressionAt } from 'acorn'
import { Parser } from './parser.js'
import { TokenTypes } from './tokentype.js'

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseExpressionTag(p) {
    const start = p.pos

    p.expectToken([TokenTypes.braceL])
    p.skipWhitespaces()
    const expression = parseExpression(p)
    p.skipWhitespaces()
    p.expectToken([TokenTypes.braceR])

    return p.node({ type: 'ExpressionTag', expression }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseQuotedExpressionTag(p) {
    const start = p.pos

    p.expectToken([TokenTypes.quoteBraceL])
    p.skipWhitespaces()
    const expression = parseExpression(p)
    p.skipWhitespaces()
    p.expectToken([TokenTypes.braceRQuote])

    return p.node({ type: 'ExpressionTag', expression }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseDoubleQuotedExpressionTag(p) {
    const start = p.pos

    p.expectToken([TokenTypes.doubleQuoteBraceL])
    p.skipWhitespaces()
    const expression = parseExpression(p)
    p.skipWhitespaces()
    p.expectToken([TokenTypes.braceRDoubleQuote])

    return p.node({ type: 'ExpressionTag', expression }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseExpression(p) {
    try {
        const node = parseExpressionAt(p.input, p.pos, {
            ecmaVersion: 'latest',
            locations: true
        })
        p.advanceTo(node.end)
        return node
    } catch (error) {
        if (typeof error.pos === 'number') {
            error.frame = p.frame(error.pos)
        }
        throw error
    }
}
