import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import buildSchema from '../editor/schema'
import { parse, serialize } from '../editor/htmlFormat'
import {
  chatFeatureSet,
  contentFeatureSet,
  fullFeatureSet,
  productionFeatureSet,
  simpleFeatureSet,
} from '../layouts/featureSets'
import type { FeatureSet } from '../editor'
import describeSchema from './describeSchema'

vi.mock(
  '@coko/client',
  async (importOriginal): Promise<Record<string, unknown>> => ({
    ...(await importOriginal<Record<string, unknown>>()),
    uuid: (): string => '<uuid>',
  }),
)

/**
 * Each new layout must build exactly the schema its old editor built. The
 * expected schemas are the snapshots recorded from the old editors, and the
 * expected saved HTML is the round-trip fixtures generated from staging.
 */

const FIXTURES = path.join(import.meta.dirname, '__fixtures__', 'roundtrip')

const read = (file: string): string =>
  fs.readFileSync(path.join(FIXTURES, file), 'utf8').replace(/\n$/, '')

const withoutApprovedChanges = (html: string): string =>
  html.replace(/<ul\b[^>]*>/g, tag =>
    tag.replace(/ data-(id|group|viewid)="[^"]*"/g, ''),
  )

const fixtureModes = (name: string): string[] =>
  fs.existsSync(path.join(FIXTURES, `${name}.tables.input.html`))
    ? ['defaults', 'samples', 'tables']
    : ['defaults', 'samples']

const withApprovedStagingChanges = (html: string): string =>
  html.replace(
    /<span class="strikethrough"[^>]*>/g,
    '<span class="strikethrough">',
  )

const noop = (): void => {}

const layouts: Record<string, () => FeatureSet> = {
  simple: () => simpleFeatureSet(),
  'simple-handlebars': () =>
    simpleFeatureSet({
      handlebarsActions: noop,
    }),
  full: () => fullFeatureSet(),
  production: () => productionFeatureSet(),
  'author-proofing': () => productionFeatureSet(),
  chat: () =>
    chatFeatureSet({ onEnterPress: noop, autoCompleteReducer: () => false }),
  cms: () => contentFeatureSet(),
}

describe('layout schemas', () => {
  Object.entries(layouts).forEach(([name, featureSet]) => {
    it(`${name} layout builds the ${name} editor schema`, () => {
      const snapshot = fs.readFileSync(
        path.join(import.meta.dirname, '__snapshots__', `schema-${name}.json`),
        'utf8',
      )

      expect(
        `${JSON.stringify(describeSchema(buildSchema(featureSet())), null, 2)}\n`,
      ).toBe(snapshot)
    })
    fixtureModes(name).forEach(mode => {
      it(`${name} layout saves the ${mode} fixture like staging`, () => {
        const schema = buildSchema(featureSet())
        const input = read(`${name}.${mode}.input.html`)
        const saved = serialize(schema, parse(schema, input).content)

        expect(withoutApprovedChanges(saved)).toBe(
          withApprovedStagingChanges(read(`${name}.${mode}.expected.html`)),
        )
      })
    })
  })
})
