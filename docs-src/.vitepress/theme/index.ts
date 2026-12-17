import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import HeroTyping from './HeroTyping.vue'
import DevLink from './DevLink.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    // the typed tagline under the hero title (home page only)
    'home-hero-info-after': () => h(HeroTyping),
    // Developer icon, next to the GitHub icon
    'nav-bar-content-after': () => h(DevLink)
  })
}
