import { defineConfig } from 'vitepress'

const APP = 'https://logidft.github.io/LogiDFT/'
const REPO = 'https://github.com/logidft/LogiDFT'

// The guide is served from /LogiDFT/docs/ next to the app (which stays at /LogiDFT/).
// Build: npm run build (writes ../docs, which GitHub Pages serves from main).
export default defineConfig({
  title: 'LogiDFT',
  description: 'Guide to LogiDFT: DFT log analysis, energy profiles, input files and Supporting Information in the browser.',
  base: '/LogiDFT/docs/',
  outDir: '../docs',
  cleanUrls: false,
  lastUpdated: false,
  appearance: 'dark',
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/LogiDFT/docs/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#1b1b1f' }]
  ],
  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'LogiDFT',
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Guide', link: '/guide/', activeMatch: '/guide/' },
      { text: 'Open the App', link: APP, target: '_self' },
      { text: 'Release Notes', link: '/release-notes' },
      {
        text: 'Repository',
        items: [
          { text: 'Source code', link: REPO },
          { text: 'Report an issue', link: REPO + '/issues' },
          { text: 'Licence', link: REPO + '#license' }
        ]
      }
    ],
    sidebar: {
      '/guide/': [
        { text: 'Introduction', collapsed: false, items: [{ text: 'Introduction', link: '/guide/' }] },
        {
          text: 'Basic Usage', collapsed: false, items: [
            { text: 'Analysing log files', link: '/guide/analyse' },
            { text: 'The energy profile', link: '/guide/profile' },
            { text: 'Building a molecule', link: '/guide/builder' },
            { text: 'Writing an SI with SI Writer', link: '/guide/si-writer' },
            { text: 'Importing a Word SI', link: '/guide/word-import' }
          ]
        },
        {
          text: 'Advanced Usage', collapsed: false, items: [
            { text: 'Thermochemistry and conformers', link: '/guide/thermochemistry' },
            { text: 'Properties, paths and tools', link: '/guide/analysis-tools' },
            { text: 'Spectra links and checks', link: '/guide/si-checks' },
            { text: 'Word and PDF export', link: '/guide/export' },
            { text: 'Keyboard shortcuts', link: '/guide/shortcuts' },
            { text: 'Running LogiDFT locally', link: '/guide/run-locally' }
          ]
        }
      ]
    },
    outline: { level: [2, 3], label: 'On this page' },
    search: { provider: 'local' },
    socialLinks: [{ icon: 'github', link: REPO }],
    footer: {
      message: 'Free for academic and industry research.',
      copyright: 'Copyright © 2026 Tushar Singha'
    },
    docFooter: { prev: 'Previous page', next: 'Next page' }
  }
})
