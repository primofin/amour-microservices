import { Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useLogin } from '../../hooks/useAuth'
import { loginSchema } from '../../lib/schemas'
import GoogleLogo from '../../assets/icons/icons8-google.svg'
import { FieldError, FormStatus, errorMessage } from '../FormError'
import './loginForm.scss'

type Values = z.infer<typeof loginSchema>

export default function LoginForm() {
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  })

  return (
    <div className="form__wrapper">
      <div className="form__title">Are you a user? </div>
      <form
        className="form__content"
        onSubmit={handleSubmit((v) => login.mutate(v))}
        noValidate
      >
        <input
          id="identifier"
          placeholder="Username or email"
          aria-label="Username or email"
          autoComplete="username"
          className="form__content__input"
          {...register('identifier')}
        />
        <FieldError message={errors.identifier?.message} />
        <input
          id="password"
          type="password"
          placeholder="Password"
          aria-label="Password"
          autoComplete="current-password"
          className="form__content__input"
          {...register('password')}
        />
        <FieldError message={errors.password?.message} />
        <FormStatus error={login.isError ? errorMessage(login.error) : null} />
        <button
          type="submit"
          className="form__content__submit-btn"
          disabled={login.isPending}
        >
          Log in to AMOUR
        </button>
      </form>
      <div className="social__login__text">Or login with your social media account</div>
      <a href="/api/v1/auth/google" className="google__link">
        <img src={GoogleLogo} className="google__link__icon" alt="" />
        login
      </a>
      <div className="forgot-password__link">
        <Link to="/auth/forgot-password">I forgot my password</Link>
      </div>
    </div>
  )
}
