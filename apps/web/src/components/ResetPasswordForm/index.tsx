import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import type { z } from 'zod'
import { authApi } from '../../api/auth'
import { resetPasswordSchema } from '../../lib/schemas'
import { FieldError, FormStatus, errorMessage } from '../FormError'
import './resetPasswordForm.scss'

type Values = z.infer<typeof resetPasswordSchema>

export default function ResetPasswordForm({ token }: { token: string }) {
  const navigate = useNavigate()
  const reset = useMutation({
    mutationFn: (v: Values) => authApi.resetPassword(token, v.password),
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '' },
  })

  useEffect(() => {
    if (!reset.isSuccess) return
    const id = window.setTimeout(() => navigate('/auth'), 1500)
    return () => window.clearTimeout(id)
  }, [reset.isSuccess, navigate])

  return (
    <div className="form__wrapper">
      <div className="form__title">enter your new password </div>
      <form
        className="form__content"
        onSubmit={handleSubmit((v) => reset.mutate(v))}
        noValidate
      >
        <input
          type="password"
          id="newPassword"
          placeholder="new password"
          aria-label="New password"
          autoComplete="new-password"
          className="form__content__input"
          {...register('password')}
        />
        <FieldError message={errors.password?.message} />
        <FormStatus
          error={reset.isError ? errorMessage(reset.error) : null}
          success={
            reset.isSuccess
              ? 'Your password has been updated. Redirecting to login…'
              : null
          }
        />
        <button
          type="submit"
          className="form__content__submit-btn"
          disabled={reset.isPending || reset.isSuccess}
        >
          reset
        </button>
      </form>
    </div>
  )
}
