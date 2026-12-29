import { Parser as AcornParser } from 'acorn'
import { TokenTypes } from './tokentype.js'
import { Parser } from './parser.js'
import { parseAttributes } from './attributes.js'

/** @import {Program} from 'acorn' */

/**
 *
 * @param {Parser} p
 * @returns
 */
export function parseScript(p) {
    const start = p.pos
    p.expectToken([TokenTypes.lte])
    p.expectToken([TokenTypes.name])
    const name = p.value
    parseAttributes(p)
    p.expectToken([TokenTypes.gte])

    const content = parseProgram(p)

    p.expectToken([TokenTypes.lteSlash])
    p.expectToken([TokenTypes.name])
    const closeNameToken = p.token()
    p.skipWhitespaces()
    p.expectToken([TokenTypes.gte])

    if (name !== closeNameToken.value) {
        p.raise(`Expected closing tag </${name}>, found </${closeNameToken.value}>`, closeNameToken)
    }
    return p.node({ type: 'Script', content }, start)
}

/**
 *
 * @param {Parser} p
 * @returns {Program}
 */
function parseProgram(p) {
    const start = p.pos
    const code = skipCode(p)

    if (code) {
        try {
            const parser = new AcornParser(
                { ecmaVersion: 'latest', sourceType: 'module', locations: true },
                code,
                start
            )
            return parser.parse()
        } catch (error) {
            if (typeof error.pos === 'number') {
                error.frame = p.frame(error.pos)
            }
            throw error
        }
    }
}

/**
 *
 * @param {Parser} p
 */
function skipCode(p) {
    while (p.pos < p.input.length) {
        const code = p.input.charCodeAt(p.pos)
        if (
            code === 60 &&
            p.input.charCodeAt(p.pos + 1) === 47 &&
            p.input.substring(p.pos + 2, p.pos + 8) === 'script'
        ) {
            return p.input.slice(0, p.pos)
        }
        p.pos++
        p.scanNewline(code)
    }
}
