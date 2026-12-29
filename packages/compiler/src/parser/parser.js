import { parseRoot } from './root.js'

/** @typedef {import('./tokentype.js').TokenType} TokenType */

/**
 * @typedef {Object} LineColumn
 * @property {number} line
 * @property {number} column
 */

/**
 * @typedef {Object} SourceLocation
 * @property {LineColumn} start
 * @property {LineColumn} end
 */

/**
 * @typedef {Object} BaseNode
 * @property {number} start
 * @property {number} end
 * @property {SourceLocation} loc
 */

/**
 * @typedef {Object} Token
 * @property {TokenType} type
 * @property {number} start
 * @property {number} end
 * @property {string} [value]
 */

/**
 * * @member {string} input
 */
export class Parser {
    constructor(input) {
        this.input = input
        this.lineStarts = [0]
        this.start = 0
        this.end = 0
        this.pos = 0
        this.type = undefined
        this.value = undefined
    }

    parse() {
        return parseRoot(this)
    }

    /**
     *
     * @param {Array<TokenType>} types
     * @param {Token} [after]
     * @returns {Token}
     */
    peakToken(types, after) {
        for (const type of types) {
            let token

            if (type.charCodes) {
                token = this.peakCharToken(type, after)
            } else {
                token = this.peakStringToken(type, after)
            }

            if (token) return token
        }
        return null
    }

    /**
     *
     * @param {Array<TokenType>} types
     */
    expectToken(types) {
        for (const type of types) {
            if (type.charCodes) {
                if (this.readCharToken(type)) return
            } else {
                if (this.readStringToken(type)) return
            }
        }

        const token = this.isEOF() ? 'EOF' : this.input[this.pos]
        this.raise(`Wrong token ${token}, expected ${types.map((t) => t.label).join(', ')}`)
    }

    /**
     *
     * @param {Array<TokenType>} types
     * @returns boolean
     */
    readToken(types) {
        for (const type of types) {
            if (type.charCodes) {
                if (this.readCharToken(type)) return true
            } else {
                if (this.readStringToken(type)) return true
            }
        }
        return false
    }

    /**
     *
     * @param {TokenType} type
     * @returns {boolean}
     */
    readStringToken(type) {
        const start = this.pos
        while (this.pos < this.input.length) {
            const code = this.input.charCodeAt(this.pos)
            if (!type.test(code, this.input, this.pos)) break

            this.pos++
            this.scanNewline(code)
        }

        if (this.pos !== start) {
            this.type = type
            this.start = start
            this.end = this.pos
            this.value = this.input.substring(this.start, this.end)
            return true
        }
        return false
    }

    /**
     *
     * @param {TokenType} type
     * @param {Token} [after]
     * @returns {Token}
     */
    peakStringToken(type, after) {
        if (after === null) return null

        const start = after?.end ?? this.pos
        let pos = start
        while (pos < this.input.length) {
            const code = this.input.charCodeAt(pos)
            if (!type.test(code, this.input, pos)) break

            pos++
            this.scanNewline(code, pos)
        }

        if (pos !== start) {
            return {
                type,
                start,
                end: pos,
                value: this.input.substring(start, pos)
            }
        }
        return null
    }

    /**
     *
     * @param {TokenType} type
     * @returns {boolean}
     */
    readCharToken(type) {
        if (this.isCharToken(type)) {
            this.type = type
            this.start = this.pos
            this.pos += type.charCodes.length
            this.end = this.pos
            this.value = undefined
            return true
        }
        return false
    }

    /**
     *
     * @param {TokenType} type
     * @param {Token} [after]
     * @returns {Token}
     */
    peakCharToken(type, after) {
        if (after === null) return null

        const pos = after?.end ?? this.pos
        if (this.isCharToken(type, pos)) {
            return {
                type,
                start: pos,
                end: pos + type.charCodes.length
            }
        }
        return null
    }

    /**
     *
     * @param {TokenType} type
     * @param {number} [pos]
     * @returns {boolean}
     */
    isCharToken(type, pos) {
        assert(!!type.charCodes)

        pos ??= this.pos
        return (
            this.input.charCodeAt(pos) === type.charCodes[0] &&
            (type.charCodes[1] ? this.input.charCodeAt(pos + 1) === type.charCodes[1] : true) &&
            (type.charCodes[2] ? this.input.charCodeAt(pos + 2) === type.charCodes[2] : true) &&
            (type.charCodes[3] ? this.input.charCodeAt(pos + 3) === type.charCodes[3] : true)
        )
    }

    /**
     *
     * @param {Token} [after]
     * @returns {Token}
     */
    peakWhitespaces(after) {
        if (after === null) return null

        let pos = after?.end ?? this.pos
        const start = pos

        while (pos < this.input.length) {
            const code = this.input.charCodeAt(pos)
            if (code === 10 || code === 32) {
                pos++
                this.scanNewline(code, pos)
                continue
            }
            break
        }

        if (pos !== start) {
            return {
                type: { label: 'whitespace' },
                start,
                end: pos
            }
        }
        return null
    }

    skipWhitespaces() {
        while (this.pos < this.input.length) {
            const code = this.input.charCodeAt(this.pos)
            if (code === 10 || code === 32) {
                this.pos++
                this.scanNewline(code)
                continue
            }
            break
        }
    }

    raiseUnexpectedToken() {
        const token = this.isEOF() ? 'EOF' : this.input[this.pos]
        this.raise(`Unexpected token ${token}`)
    }

    isEOF() {
        return this.pos === this.input.length
    }

    /**
     * Throw a SyntaxError with start/end offsets, ESTree loc, and a visual code frame
     * @param {string} message
     * @param {number | Token} [token]
     */
    raise(message, token = this.pos) {
        const pos = typeof target === 'number' ? token : token.start
        const loc = this.loc(pos)

        const error = new SyntaxError(`${message} (${loc.line}:${loc.column})`)
        error.pos = pos
        error.loc = loc
        error.frame = this.frame(pos)
        throw error
    }

    /**
     *
     * @returns {Token}
     */
    token() {
        return {
            type: this.type,
            start: this.start,
            end: this.end,
            value: this.value
        }
    }

    /**
     * Attach ESTree start, end, and loc properties to an AST node
     * @template T
     * @param {T} data
     * @param {number} start
     * @returns {T & BaseNode}
     */
    node(data, start) {
        data.start = start
        data.end = this.pos
        data.loc = {
            start: this.loc(start),
            end: this.loc(this.pos)
        }
        return data
    }

    /**
     * Convert a 0-based character offset into { line (1-based), column (0-based) }
     * @param {number} pos
     * @returns {LineColumn}
     */
    loc(pos = this.pos) {
        for (let i = this.lineStarts.length - 1; i >= 0; i--) {
            if (this.lineStarts[i] <= pos) {
                return { line: i + 1, column: pos - this.lineStarts[i] }
            }
        }
        return { line: 1, column: pos }
    }

    /**
     * Generate a 3-line code snippet with a caret (^) pointing at `pos`
     * @param {number} [pos]
     * @returns {string}
     */
    frame(pos = this.pos) {
        const { line, column } = this.loc(pos)
        let currentLine = Math.max(1, line - 1)
        const start = this.lineStarts[currentLine - 1]

        // Find the end of (line + 1)
        let end = this.input.indexOf('\n', this.lineStarts[line - 1])
        if (end !== -1) {
            end = this.input.indexOf('\n', end + 1)
        }

        const lines = this.input.slice(start, end === -1 ? undefined : end).split(/\r?\n/)
        const gutterWidth = String(currentLine + lines.length - 1).length
        const result = []

        for (const text of lines) {
            const lineNum = String(currentLine).padStart(gutterWidth, ' ')
            if (currentLine === line) {
                result.push(`> ${lineNum} | ${text}`)
                result.push(`${' '.repeat(gutterWidth + 3)}| ${' '.repeat(column)}^`)
            } else {
                result.push(`  ${lineNum} | ${text}`)
            }
            currentLine++
        }

        return result.join('\n')
    }

    /**
     * Advance pos directly (e.g., after Acorn parses a block) while recording any newlines skipped
     * @param {number} pos
     */
    advanceTo(pos) {
        while (this.pos < this.input.length) {
            if ((this.pos < pos)) {
                const code = this.input.charCodeAt(this.pos)
                this.pos++
                this.scanNewline(code)
                continue
            }
            break
        }
    }

    /**
     * Record a newline if it hasn't already been added to lineStarts
     * @param {number} pos - Index right after the newline character
     * @param {number} code - Character code
     */
    scanNewline(code, pos = this.pos) {
        if (code === 10 && pos > this.lineStarts[this.lineStarts.length - 1]) {
            this.lineStarts.push(pos)
        }
    }
}

/**
 *
 * @param {boolean} test
 */
function assert(test) {
    if (!test) throw new Error('assert error')
}
