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
      <div className="auth__content">
        {login ? (
          <LoginForm />
        ) : (
          <button className="auth__login-btn" onClick={() => setLogin(true)}>
            Login
          </button>
        )}
        <div className="divider" />
        {login ? (
          <button className="auth__register-btn" onClick={() => setLogin(false)}>
            Register
          </button>
        ) : (
          <RegisterForm />
        )}
      </div>
    </Page>
  )
}
