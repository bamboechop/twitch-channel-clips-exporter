import { createApp } from 'vue'
import App from './App.vue'
import { countPageview } from './app/analytics'
import './ui/style.css'

// Mounting Vue can synchronously replace a callback URL with "/".
void countPageview()
createApp(App).mount('#app')
