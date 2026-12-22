import { createApp } from 'vue'
import App from './App.vue'
import { i18n } from './i18n'
import { countPageview } from './app/analytics'
import './ui/style.css'

// Mounting Vue can synchronously replace a callback URL with "/".
void countPageview()
createApp(App).use(i18n).mount('#app')
