import { describe, it, expect } from 'vitest'
import { preprocess } from '../src/preprocess.js'

const PREPROCESSOR_1 = {
    script({ content }) {
        return {
            code: content.replace('red', 'blue'),
            attributes: { lang: false }
        }
    },
    markup({ content }) {
        return {
            code: content.trim().toUpperCase(),
            attributes: { lang: false }
        }
    },
    style({ content }) {
        return {
            code: content.replace('red', 'blue'),
            attributes: { lang: false },
            dependencies: ['/tokens.css']
        }
    }
}

const PREPROCESSOR_2 = {
    markup({ content }) {
        return {
            code: `<p>${content}</p>`,
            dependencies: ['/extra.css']
        }
    }
}

describe('preprocess', () => {
    it('runs multiple preprocessors across script, markup, and style blocks', async () => {
        const source = `<script lang="ts">
const color = 'red'
</script>

<template lang="custom">
hello

<style lang="postcss">
:host { color: red; }
</style>
</template>`

        const { code, dependencies } = await preprocess(source, [PREPROCESSOR_1, PREPROCESSOR_2])

        expect(code).toBe(`<script>
const color = 'blue'
</script>

<template><p>HELLO</p>
<style>
:host { color: blue; }
</style>
</template>`)
        expect(dependencies).toEqual(['/extra.css', '/tokens.css'])
    })
})
