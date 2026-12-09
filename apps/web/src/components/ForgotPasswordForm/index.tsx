import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import type { z } from 'zod'
import { authApi } from '../../api/auth'
import { forgotPasswordSchema } from '../../lib/schemas'
import { FieldError, FormStatus, errorMessage } from '../FormError'
import './forgotPasswordForm.scss'

type Values = z.infer<typeof forgotPasswordSchema>

export default function ForgotPasswordForm() {
  const send = useMutation({ mutationFn: (v: Values) => authApi.forgotPassword(v.email) })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  return (
    <div className="form__wrapper">
      <div className="form__title">RECOVER YOUR PASSWORD </div>
      <p>We will send you an e-mail to reset your password: </p>
      <form
        className="form__content"
        onSubmit={handleSubmit((v) => send.mutate(v))}
        noValidate
      >
        <input
          id="email"
          type="email"
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          className="form__content__input"
          {...register('email')}
        />
        <FieldError message={errors.email?.message} />
        <FormStatus
          error={send.isError ? errorMessage(send.error) : null}
          success={send.data?.message}
        />
        <button
          type="submit"
          className="form__content__submit-btn"
          disabled={send.isPending}
        >
          SEND
        </button>
      </form>
    </div>
  )
}
