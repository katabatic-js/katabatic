import { parseFragment } from './element.js'
import { parseExpression } from './expression.js'
import { Parser } from './parser.js'
import { TokenTypes } from './tokentype.js'

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseEachBlock(p) {
    const start = p.pos
    p.expectToken([TokenTypes.braceLHash, TokenTypes.braceLColumn])
    p.expectToken([TokenTypes.name])
    const name = p.value

    p.skipWhitespaces()
    const expression = parseExpression(p)

    p.skipWhitespaces()
    p.expectToken([TokenTypes.name])
    const as = p.value
    if (as !== 'as') p.raise(`Expected keyword as, found ${as}`, p.start)

    p.skipWhitespaces()
    const context = parseIdentifier(p)

    let key
    p.skipWhitespaces()
    if (p.readToken([TokenTypes.parenthesesL])) {
        key = parseExpression(p)
        p.expectToken([TokenTypes.parenthesesR])
    }

    p.skipWhitespaces()
    p.expectToken([TokenTypes.braceR])

    const body = parseFragment(p)

    p.expectToken([TokenTypes.braceLSlash])
    p.expectToken([TokenTypes.name])
    const closeNameToken = p.token()
    p.skipWhitespaces()
    p.expectToken([TokenTypes.braceR])

    if (name !== closeNameToken.value) {
        p.raise(
            `Expected closing block {/${name}}, found {/${closeNameToken.value}}`,
            closeNameToken
        )
    }

    return p.node({ type: 'EachBlock', expression, context, key, body }, start)
}

/**
 *
 * @param {Parser} p
 * @returns
 */
function parseIdentifier(p) {
    const start = p.pos
    p.expectToken([TokenTypes.name])
    const name = p.value

    return p.node({ type: 'Identifier', name }, start)
}
