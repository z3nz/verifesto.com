import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
// Fonts are served from verifesto.com itself, not Google (faster, and no
// third party sees visitors). Latin subsets load only when needed.
import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/fraunces/opsz-italic.css'
import '@fontsource-variable/inter'
import './style.css'

createApp(App).use(router).mount('#app')
