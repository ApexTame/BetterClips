import antfu from '@antfu/eslint-config'
import hooks from 'eslint-plugin-react-hooks'

export default antfu(
  {
    react: true,
    typescript: true,
    jsonc: false,
    stylistic: {
      indent: 2,
      quotes: 'single',
      semi: false,
    },
    ignores: [
      'dist/**',
      '.agents/**',
      '.local/**',
    ],
    rules: {
      'no-console': [
        'error',
        {
          allow: ['warn', 'error', 'info'],
        },
      ],
      'style/brace-style': [
        'error',
        'stroustrup',
        { allowSingleLine: false },
      ],
      'style/max-statements-per-line': [
        'error',
        { max: 1 },
      ],
      'style/object-property-newline': [
        'error',
        { allowAllPropertiesOnSameLine: true },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
)
