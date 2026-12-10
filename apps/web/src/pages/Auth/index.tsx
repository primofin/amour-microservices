import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import Page from '../../components/Page'
import LoginForm from '../../components/LoginForm'
import RegisterForm from '../../components/RegisterForm'
import { useMe } from '../../hooks/useAuth'
import './auth.scss'

export default function Auth() {
  const { data: user } = useMe()
  const location = useLocation()
  const [login, setLogin] = useState(true)
  const from = (location.state as { from?: string } | null)?.from

  if (user) return <Navigate to={from ?? '/'} replace />

  return (
    <Page title="LOGIN/CREATE NEW ACCOUNT" className="auth__wrapper">
      <main className="auth__content">
        <div className="auth__card">
          {login ? <LoginForm /> : <RegisterForm />}
          <p className="auth__switch">
            {login ? 'New to AMOUR?' : 'Already have an account?'}{' '}
            <button
              type="button"
              className="auth__switch-btn"
              onClick={() => setLogin(!login)}
            >
              {login ? 'Sign up' : 'Log in'}
            </button>
          </p>
        </div>
      </main>
    </Page>
  )
}
