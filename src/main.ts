import { createApp } from 'vue'
if (import.meta.env.DEV && new URLSearchParams(location.search).has('variant')) {
  import('./prototype/Design.vue').then(({ default: design }) => createApp(design).mount('#app'))
} else {
  Promise.all([import('./App.vue'), import('./style.css')]).then(([{ default: app }]) =>
    createApp(app).mount('#app'),
  )
}
