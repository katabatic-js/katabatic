import { describe, expect, it } from 'vitest'
import { parse } from '../../src/parser'

describe('parse()', () => {
    describe('with template containing comments', () => {
        it('should return an AST succesfully', () => {
            const ast = parse(`<template><div><!-- comment --></div></template>`)
            expect(ast).not.toBeNull()
        })
    })

    describe('with template containing &', () => {
        it('should return an AST succesfully', () => {
            const ast = parse(`<template><div>&</div></template>`)
            expect(ast).not.toBeNull()
        })
    })

    describe('with wrong start tag', () => {
        it('should throw a SyntaxError', () => {
            expect(() => parse(`<div>`)).toThrowError(
                expect.objectContaining({
                    name: 'SyntaxError',
                    message: expect.stringContaining(
                        'Unexpected top-level tag <div>, expected <script> or <template> (1:1)'
                    )
                })
            )
        })
    })

    describe('with JS error', () => {
        it('should throw a SyntaxError', () => {
            expect(() => parse(`<script>const var = 2</script>`)).toThrowError(
                expect.objectContaining({
                    name: 'SyntaxError',
                    message: expect.stringContaining("Unexpected keyword 'var' (1:14)")
                })
            )
        })
    })

    describe('with JS error in attribute expression', () => {
        it('should throw a SyntaxError', () => {
            expect(() =>
                parse(`<template><div onclick="{process@(event)}" /></template>`)
            ).toThrowError(
                expect.objectContaining({
                    name: 'SyntaxError',
                    message: expect.stringContaining("Unexpected character '@' (1:32)")
                })
            )
        })
    })

    describe('with CSS error', () => {
        it('should throw a SyntaxError', () => {
            expect(() =>
                parse(`<template><style>div {color: red{;}</style></template>`)
            ).toThrowError(
                expect.objectContaining({
                    name: 'SyntaxError',
                    message: expect.stringContaining('Unexpected input (1:32)')
                })
            )
        })
    })
})
