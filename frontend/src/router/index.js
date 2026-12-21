import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'
import { findProject } from '../content/projects.js'

const IntakeView = () => import('../views/IntakeView.vue')
const PortfolioView = () => import('../views/PortfolioView.vue')
const ProjectView = () => import('../views/ProjectView.vue')
const PrivacyView = () => import('../views/PrivacyView.vue')
const PortalLogin = () => import('../views/PortalLogin.vue')
const PortalHome = () => import('../views/PortalHome.vue')
const PortalDemo = () => import('../views/PortalDemo.vue')
const PortalPassword = () => import('../views/PortalPassword.vue')
const PortalRemoved = () => import('../views/PortalRemoved.vue')

const routes = [
  { path: '/', name: 'intake', component: IntakeView },
  { path: '/portfolio', name: 'portfolio', component: PortfolioView },
  { path: '/privacy', name: 'privacy', component: PrivacyView },
  {
    path: '/portfolio/:slug',
    name: 'project',
    component: ProjectView,
    props: true,
    beforeEnter: (to) => (findProject(to.params.slug) ? true : { name: 'portfolio' }),
  },
  { path: '/portal/login', name: 'portal-login', component: PortalLogin, meta: { portal: true } },
  {
    path: '/portal',
    name: 'portal-dashboard',
    component: PortalHome,
    meta: { portal: true, requiresAuth: true },
  },
  {
    path: '/portal/demo/:id',
    name: 'portal-demo',
    component: PortalDemo,
    props: true,
    meta: { portal: true, requiresAuth: true },
  },
  {
    path: '/portal/password',
    name: 'portal-password',
    component: PortalPassword,
    meta: { portal: true, requiresAuth: true },
  },
  { path: '/portal/removed', name: 'portal-removed', component: PortalRemoved },
  // Links from the old Django portal
  { path: '/portal/project/:id', redirect: '/portal' },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash }
    if (to.path !== from.path) return { top: 0 }
  },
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
