import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'

const IntakeView = () => import('../views/IntakeView.vue')
const PortalLogin = () => import('../views/PortalLogin.vue')
const PortalDashboard = () => import('../views/PortalDashboard.vue')
const PortalProject = () => import('../views/PortalProject.vue')

const routes = [
  { path: '/', name: 'intake', component: IntakeView },
  { path: '/portal/login', name: 'portal-login', component: PortalLogin, meta: { portal: true } },
  {
    path: '/portal',
    name: 'portal-dashboard',
    component: PortalDashboard,
    meta: { portal: true, requiresAuth: true },
  },
  {
    path: '/portal/project/:id',
    name: 'portal-project',
    component: PortalProject,
    props: true,
    meta: { portal: true, requiresAuth: true },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Only portal routes wait for the session check. Public pages never touch the
// API, so they render even when it is down.
router.beforeEach(async (to) => {
  if (!to.meta.portal) return

  const { ensureLoaded, isAuthenticated } = useAuth()
  await ensureLoaded()

  if (to.meta.requiresAuth && !isAuthenticated.value) {
    return { name: 'portal-login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'portal-login' && isAuthenticated.value) {
    return { name: 'portal-dashboard' }
  }
})

export default router
