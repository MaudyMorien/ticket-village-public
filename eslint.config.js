// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['dist/', 'node_modules/', 'state/'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ['src/**/*.ts', 'hooks/**/*.js', 'scripts/**/*.js', '*.js'],
        languageOptions: { globals: globals.node },
    },
    {
        files: ['client/**/*.ts'],
        languageOptions: { globals: globals.browser },
    },
    {
        rules: {
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' },
            ],
            'no-empty': ['error', { allowEmptyCatch: true }],
        },
    },
    {
        // The client and the server only meet through the contract (ADR 0006).
        files: ['client/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [{ group: ['**/src/**'], message: 'The client may only import the contract, not server code.' }] },
            ],
        },
    },
    {
        files: ['src/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [{ group: ['**/client/**'], message: 'The server may only import the contract, not client code.' }] },
            ],
        },
    },
    {
        // Dependencies point inwards (docs/architecture.md, Layers). These rules replace the one above for
        // these folders, so they repeat its client pattern.
        files: ['src/shared-kernel/**/*.ts', 'src/*/domain/**/*.ts'],
        ignores: ['**/*.test.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        { group: ['**/client/**'], message: 'The server may only import the contract, not client code.' },
                        { group: ['node:*'], message: 'The domain is pure: no I/O, no Node APIs.' },
                        { group: ['**/contract/**'], message: 'The domain does not know the API; map to the contract outside it.' },
                        {
                            group: ['**/application/**', '**/infrastructure/**'],
                            message: 'The domain depends on nothing but the shared kernel.',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ['src/*/application/**/*.ts'],
        ignores: ['**/*.test.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        { group: ['**/client/**'], message: 'The server may only import the contract, not client code.' },
                        { group: ['**/infrastructure/**'], message: 'Use cases talk to adapters through their ports.' },
                    ],
                },
            ],
        },
    },
    {
        files: ['src/interfaces/**/*.ts'],
        ignores: ['**/*.test.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        { group: ['**/client/**'], message: 'The server may only import the contract, not client code.' },
                        { group: ['**/infrastructure/**'], message: 'Driving adapters call use cases; the bootstrap wires the adapters.' },
                    ],
                },
            ],
        },
    },
);
