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

const layoutsWithoutMath = ['simple', 'simple-handlebars', 'chat', 'cms']

const withoutMath = (html: string): string =>
  html
    .replace(
      /<math-display class="math-node">([^<]*)<\/math-display>/g,
      '<p class="paragraph">$1</p>',
    )
    .replace(/<math-inline class="math-node">([^<]*)<\/math-inline>/g, '$1')

const layoutsWithoutTrackChanges = [
  'simple',
  'simple-handlebars',
  'chat',
  'cms',
]

// Editors without track changes don't keep block-level tracking data.
const withoutBlockTracking = (html: string): string =>
  html.replace(/<(p|li|ul|ol|figure)\b[^>]*>/g, tag =>
    tag.replace(/ data-(id|track|group|viewid)="[^"]*"/g, ''),
  )

const withApprovedStagingChanges = (html: string, layout: string): string => {
  const changed = html
    .replace(
      /<span class="strikethrough"[^>]*>/g,
      '<span class="strikethrough">',
    )
    .replace(/<\/?math-select>/g, '')
    .replace(/<img\b[^>]*>/g, tag => tag.replace(/ data-id="[^"]*"/, ''))
    .replace(/<figcaption\b[^>]*>/g, '<figcaption>')
    .replace(
      /<span class="callout" id=""/g,
      '<span class="callout" id="<uuid>"',
    )
    .replace(/<span class="(insertion|deletion)"[^>]*>/g, tag =>
      tag.replace(/ style="[^"]*"/, ''),
    )

  const withoutTracking = layoutsWithoutTrackChanges.includes(layout)
    ? withoutBlockTracking(changed)
    : changed

  return layoutsWithoutMath.includes(layout)
    ? withoutMath(withoutTracking)
    : withoutTracking
}

const noop = (): void => {}

const layouts: Record<string, () => FeatureSet> = {
  simple: () => simpleFeatureSet(),
  'simple-handlebars': () =>
    simpleFeatureSet({
      handlebarsVariables: () => [],
    }),
  full: () => fullFeatureSet(),
  production: () => productionFeatureSet(),
  'author-proofing': () => productionFeatureSet(),
  chat: () => chatFeatureSet({ onEnterPress: noop, mentionUsers: () => [] }),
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
          withApprovedStagingChanges(
            read(`${name}.${mode}.expected.html`),
            name,
          ),
        )
      })
    })
  })
})
