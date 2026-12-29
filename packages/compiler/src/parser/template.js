import { parseAttributes } from './attributes.js'
import { parseFragment } from './element.js'
import { Parser } from './parser.js'
import { TokenTypes } from './tokentype.js'

/**
 *
 * @param {Parser} p
 */
export function parseTemplate(p) {
    const start = p.pos

    p.expectToken([TokenTypes.lte])
    p.expectToken([TokenTypes.name])
    const name = p.value
    const attributes = parseAttributes(p)
    p.expectToken([TokenTypes.gte])

    const fragment = parseFragment(p, true, true)

    p.expectToken([TokenTypes.lteSlash])
    p.expectToken([TokenTypes.name])
    const closeNameToken = p.token()
    p.skipWhitespaces()
    p.expectToken([TokenTypes.gte])

    if (name !== closeNameToken.value) {
        p.raise(`Expected closing tag </${name}>, found </${closeNameToken.value}>`, closeNameToken)
    }
    return p.node({ type: 'Template', attributes, fragment }, start)
}
