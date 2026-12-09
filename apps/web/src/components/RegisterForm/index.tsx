import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRegister } from '../../hooks/useAuth'
import {
  emptyToUndefined,
  registerFormSchema,
  type RegisterForm as Values,
} from '../../lib/schemas'
import { FieldError, FormStatus, errorMessage } from '../FormError'
import './registerForm.scss'

export default function RegisterForm() {
  const registerUser = useRegister()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { username: '', password: '', firstName: '', lastName: '', email: '' },
  })

  const onSubmit = (v: Values) =>
    registerUser.mutate({
      username: v.username,
      email: v.email,
      password: v.password,
      firstName: emptyToUndefined(v.firstName ?? ''),
      lastName: emptyToUndefined(v.lastName ?? ''),
    })

  return (
    <div className="register form__wrapper">
      <div className="form__title">Is this your first visit?</div>
      <form className="form__content" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label htmlFor="reg-username" className="form__content__label">
          Username:
        </label>
        <input
          id="reg-username"
          placeholder="john123"
          autoComplete="username"
          className="form__content__input"
          {...register('username')}
        />
        <FieldError message={errors.username?.message} />
        <label htmlFor="reg-password" className="form__content__label">
          Password:
        </label>
        <input
          id="reg-password"
          type="password"
          placeholder="your password"
          autoComplete="new-password"
          className="form__content__input"
          {...register('password')}
        />
        <FieldError message={errors.password?.message} />
        <label htmlFor="reg-firstName" className="form__content__label">
          First Name:
        </label>
        <input
          id="reg-firstName"
          placeholder="John"
          autoComplete="given-name"
          className="form__content__input"
          {...register('firstName')}
        />
        <FieldError message={errors.firstName?.message} />
        <label htmlFor="reg-lastName" className="form__content__label">
          Last Name:
        </label>
        <input
          id="reg-lastName"
          placeholder="Doe"
          autoComplete="family-name"
          className="form__content__input"
          {...register('lastName')}
        />
        <FieldError message={errors.lastName?.message} />
        <label htmlFor="reg-email" className="form__content__label">
          Email:
        </label>
        <input
          id="reg-email"
          type="email"
          placeholder="john@gmail.com"
          autoComplete="email"
          className="form__content__input"
          {...register('email')}
        />
        <FieldError message={errors.email?.message} />
        <FormStatus
          error={registerUser.isError ? errorMessage(registerUser.error) : null}
        />
        <button
          type="submit"
          className="form__content__submit-btn"
          disabled={registerUser.isPending}
        >
          Register
        </button>
      </form>
    </div>
  )
}
