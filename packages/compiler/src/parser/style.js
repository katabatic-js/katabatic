import { parse } from 'css-tree'
import { TokenTypes } from './tokentype.js'
import { Parser } from './parser.js'

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseStyle(p) {
    const start = p.pos
    p.expectToken([TokenTypes.lte])
    p.expectToken([TokenTypes.name])
    const name = p.value

    p.skipWhitespaces()
    p.expectToken([TokenTypes.gte])

    const content = parseCSS(p)

    p.expectToken([TokenTypes.lteSlash])
    p.expectToken([TokenTypes.name])
    const closeNameToken = p.token()
    p.skipWhitespaces()
    p.expectToken([TokenTypes.gte])

    if (name !== closeNameToken.value) {
        p.raise(`Expected closing tag </${name}>, found </${closeNameToken.value}>`, closeNameToken)
    }
    return p.node({ type: 'Style', content }, start)
}

/**
 *
 * @param {Parser} p
 */
function parseCSS(p) {
    const offset = p.pos
    const { line, column } = p.loc()
    const css = skipCSS(p)

    if (css) {
        try {
            return parse(css, {
                positions: true,
                offset,
                line,
                column: column + 1, // css-tree uses 1-based columns
                onParseError(err) {
                    throw err
                }
            })
        } catch (error) {
            if (typeof error.offset === 'number') {
                const pos = error.offset
                const column = error.column - 1 // Convert css-tree's 1-based column to 0-based
                const line = error.line
                error.pos = pos
                error.loc = { line, column }
                error.frame = p.frame(pos)
                error.message = `${error.rawMessage || error.message} (${line}:${column})`
            }
            throw error
        }
    }
}

/**
 *
 * @param {Parser} p
 */
function skipCSS(p) {
    const start = p.pos

    while (p.pos < p.input.length) {
        const code = p.input.charCodeAt(p.pos)
        if (
            p.input.charCodeAt(p.pos) === 60 &&
            p.input.charCodeAt(p.pos + 1) === 47 &&
            p.input.substring(p.pos + 2, p.pos + 7) === 'style'
        ) {
            return p.input.slice(start, p.pos)
        }
        p.pos++
        p.scanNewline(code)
    }
}
