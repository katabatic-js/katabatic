
import { parseFragment } from './element.js'
import { parseExpression } from './expression.js'
import { Parser } from './parser.js'
import { TokenTypes } from './tokentype.js'

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseIfBlock(p, elseif = false) {
    const start = p.pos
    p.expectToken([TokenTypes.braceLHash, TokenTypes.braceLColumn])
    p.expectToken([TokenTypes.name])
    const name = p.value

    if (elseif) {
        p.skipWhitespaces()
        p.expectToken([TokenTypes.name])
    }

    const test = parseExpression(p)
    p.expectToken([TokenTypes.braceR])
    const consequent = parseFragment(p)

    const punctToken = p.peakToken([TokenTypes.braceLColumn])
    const nameToken1 = p.peakToken([TokenTypes.name], punctToken)
    const whitespaceToken = p.peakWhitespaces(nameToken1)
    const nameToken2 = p.peakToken([TokenTypes.name], whitespaceToken)

    let alternate
    if (nameToken1?.value === 'else' && nameToken2?.value === 'if') {
        alternate = fragment([parseIfBlock(p, true)])
    } else if (nameToken1?.value === 'else') {
        p.expectToken([TokenTypes.braceLColumn])
        p.expectToken([TokenTypes.name])
        p.skipWhitespaces()
        p.expectToken([TokenTypes.braceR])

        alternate = parseFragment(p)
    } else if (punctToken) {
        p.raise(
            `Expected alternate block ({:else} or {:else if}}), found {:${nameToken1?.value ?? ''}}`,
            nameToken1
        )
    }

    if (!elseif) {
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
    }

    return p.node({ type: 'IfBlock', elseif, test, consequent, alternate }, start)
}

function fragment(nodes) {
    return { type: 'Fragment', nodes }
}
