import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import pluginOxlint from 'eslint-plugin-oxlint'
import skipFormatting from 'eslint-config-prettier/flat'

export default defineConfig([
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,js,mjs,jsx}'],
  },

  // blogs/ 是 Obsidian 内容库，包含第三方插件与主题脚本，不属于本站源码
  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'blogs/**']),

  {
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },

  // 构建/工具脚本运行在 Node 环境（generate、postbuild、图片优化等）
  {
    name: 'scripts/node-globals',
    files: ['scripts/**/*.{js,mjs}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },

  // CommonJS 脚本（如 .cjs 调试脚本）使用 Node 全局变量（require / module 等）
  {
    name: 'commonjs/node-globals',
    files: ['**/*.cjs'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },

  // public/sw.js 运行在 ServiceWorkerGlobalScope，没有 window 与 document
  {
    name: 'public/sw/worker-globals',
    files: ['public/sw.js'],
    languageOptions: {
      globals: {
        ...globals.serviceworker,
      },
    },
  },

  js.configs.recommended,
  ...pluginVue.configs['flat/essential'],

  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),

  skipFormatting,
])
