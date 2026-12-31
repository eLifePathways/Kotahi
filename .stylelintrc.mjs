import { stylelint } from '@coko/lint'

stylelint.rules = {
  ...stylelint.rules,
  'selector-type-no-unknown': [
    true,
    { ignore: ['custom-elements'], ignoreTypes: ['footnote'] },
  ],
  'selector-class-pattern': [
    '^(([a-z][a-z0-9]*)(-[a-z0-9]+)*|ProseMirror(-[a-z]+)*|selectedCell)$',
    {
      message: selector =>
        `Expected class selector "${selector}" to be kebab-case (or a ProseMirror class)`,
    },
  ],
}

stylelint.ignoreFiles = [
  'packages/client/_build/**',
  'packages/client/stats.html',
]

export default stylelint
