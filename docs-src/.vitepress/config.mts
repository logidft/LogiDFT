import { defineConfig } from 'vitepress'

const APP = 'https://logidft.github.io/LogiDFT/'
const REPO = 'https://github.com/logidft/LogiDFT'
const SITE = 'https://logidft.github.io/LogiDFT/docs/'
const OG_IMAGE = SITE + 'og-image.png'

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
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/LogiDFT/docs/logo.svg?v=2' }],
    ['meta', { name: 'theme-color', content: '#1b1b1f' }],
    // link previews (chat apps, social media): the landing page picture
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'LogiDFT' }],
    ['meta', { property: 'og:image', content: OG_IMAGE }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: 'LogiDFT landing page' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:image', content: OG_IMAGE }]
  ],
  // each page's own title, description and address in its link preview
  transformHead({ pageData, title, description }) {
    const url = SITE + pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html')
    return [
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }]
    ]
  },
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
            { text: 'Building a molecule', link: '/guide/builder' },
            { text: 'Analysing log files', link: '/guide/analyse' },
            { text: 'The energy profile', link: '/guide/profile' },
            { text: 'Checking jobs with Job Doctor', link: '/guide/job-doctor' },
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
