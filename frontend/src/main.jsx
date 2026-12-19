import '@fontsource-variable/mona-sans/wght.css'
import '@fontsource-variable/tektur/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './index.css'

import { MotionConfig } from 'framer-motion'
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { CommandPaletteProvider } from './components/CommandPalette'
import { watchFilm } from './components/FrameField'
import { Layout } from './components/Layout'
import { GuestOnly, ProtectedRoute } from './components/guards'
import { Spinner } from './components/ui'
import { AuthProvider } from './context/AuthContext'
import { startPointerEffects } from './lib/pointer'
import Landing from './pages/Landing'
import { NotFound } from './pages/Status'

// Everything past the landing page is split into its own chunk and loaded on demand.
const pages = {
  auth: () => import('./pages/Auth'),
  catalog: () => import('./pages/Catalog'),
  course: () => import('./pages/CourseDetail'),
  lesson: () => import('./pages/LessonPlayer'),
  dashboard: () => import('./pages/Dashboard'),
  leaderboard: () => import('./pages/Leaderboard'),
  certificates: () => import('./pages/Certificates'),
  verify: () => import('./pages/Verify'),
  profile: () => import('./pages/Profile'),
  studio: () => import('./pages/instructor/Studio'),
  editor: () => import('./pages/instructor/CourseEditor'),
  admin: () => import('./pages/admin/Admin'),
}
const Login = lazy(() => pages.auth().then((m) => ({ default: m.Login })))
const Register = lazy(() => pages.auth().then((m) => ({ default: m.Register })))
const VerifyEmail = lazy(() => pages.auth().then((m) => ({ default: m.VerifyEmail })))
const ForgotPassword = lazy(() => pages.auth().then((m) => ({ default: m.ForgotPassword })))
const Catalog = lazy(pages.catalog)
const CourseDetail = lazy(pages.course)
const LessonPlayer = lazy(pages.lesson)
const Dashboard = lazy(pages.dashboard)
const Leaderboard = lazy(pages.leaderboard)
const Certificates = lazy(pages.certificates)
const Verify = lazy(pages.verify)
const Profile = lazy(pages.profile)
const Studio = lazy(pages.studio)
const CourseEditor = lazy(pages.editor)
const Admin = lazy(pages.admin)

// Once the film can play, fetch the common page chunks in the background so moving between pages
// never waits on a download. Not earlier: on a slow connection they would hold up the first page.
let fetched = false
watchFilm(({ loaded, total }) => {
  if (fetched || loaded < total) return
  fetched = true
  // One at a time and only when the browser has nothing else to do, so scrolling never notices.
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 600))
  const rest = ['catalog', 'course', 'auth', 'leaderboard', 'verify', 'dashboard', 'lesson', 'certificates', 'profile']
  const next = () => {
    const k = rest.shift()
    if (k) idle(() => pages[k]().catch(() => {}).finally(next))
  }
  next()
})

startPointerEffects()

const STAFF = ['INSTRUCTOR', 'ADMIN']

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
      <AuthProvider>
        <CommandPaletteProvider>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route element={<Layout />}>
              {/* Public */}
              <Route index element={<Landing />} />
              <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
              <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
              <Route path="verify-email" element={<GuestOnly><VerifyEmail /></GuestOnly>} />
              <Route path="forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
              <Route path="courses" element={<Catalog />} />
              <Route path="courses/:slug" element={<CourseDetail />} />
              <Route path="leaderboard" element={<Leaderboard />} />
              <Route path="verify" element={<Verify />} />
              <Route path="verify/:code" element={<Verify />} />

              {/* Learners: staff accounts are sent to their own home page */}
              <Route element={<ProtectedRoute roles={['STUDENT']} sendHome />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="certificates" element={<Certificates />} />
              </Route>

              {/* Any signed-in user (staff open lessons in preview) */}
              <Route element={<ProtectedRoute />}>
                <Route path="learn/:lessonId" element={<LessonPlayer />} />
                <Route path="profile" element={<Profile />} />
              </Route>

              {/* Role-protected */}
              <Route element={<ProtectedRoute roles={STAFF} />}>
                <Route path="studio" element={<Studio />} />
                <Route path="studio/courses/new" element={<CourseEditor />} />
                <Route path="studio/courses/:slug" element={<CourseEditor />} />
              </Route>
              <Route element={<ProtectedRoute roles={['ADMIN']} />}>
                <Route path="admin" element={<Admin />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 4000,
            style: { background: 'linear-gradient(120deg, color-mix(in oklab, var(--accent) 12%, var(--color-panel)), var(--color-panel) 60%)', color: 'var(--color-paper)', border: '1px solid color-mix(in oklab, var(--accent) 30%, var(--color-line))', borderRadius: 0, padding: '12px 16px', fontSize: '15px', boxShadow: 'var(--shadow-panel)' },
            success: { iconTheme: { primary: 'var(--color-pass)', secondary: 'var(--color-panel)' } },
            error: { iconTheme: { primary: 'var(--color-fail)', secondary: 'var(--color-panel)' } },
          }}
        />
        </CommandPaletteProvider>
      </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  </StrictMode>,
)
