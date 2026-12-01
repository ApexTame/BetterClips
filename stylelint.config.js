export default {
  extends: ['stylelint-config-standard-scss'],
  ignoreFiles: ['dist/**', 'node_modules/**', '.agents/**'],
  rules: {
    'selector-class-pattern': null,
    'scss/dollar-variable-pattern': null,
    'declaration-empty-line-before': null,
    'custom-property-empty-line-before': null,
    'no-descending-specificity': null,
  },
}
