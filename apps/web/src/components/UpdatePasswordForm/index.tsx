import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import type { z } from 'zod'
import { usersApi } from '../../api/auth'
import { changePasswordSchema } from '../../lib/schemas'
import { FieldError, FormStatus, errorMessage } from '../FormError'
import './updatePasswordForm.scss'

type Values = z.infer<typeof changePasswordSchema>

export default function UpdatePasswordForm({ userId }: { userId: string }) {
  const change = useMutation({
    mutationFn: (v: Values) =>
      usersApi.changePassword(userId, v.oldPassword, v.newPassword),
  })
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { oldPassword: '', newPassword: '' },
  })

  return (
    <div className="personal__form">
      <div className="form__title personal__form__title">change password </div>
      <form
        className="form__content personal__form__content"
        onSubmit={handleSubmit((v) => change.mutate(v, { onSuccess: () => reset() }))}
        noValidate
      >
        <label htmlFor="oldPassword" className="form__content__label">
          Current password
        </label>
        <input
          type="password"
          id="oldPassword"
          placeholder="Your current password"
          autoComplete="current-password"
          className="form__content__input"
          {...register('oldPassword')}
        />
        <FieldError message={errors.oldPassword?.message} />
        <label htmlFor="newPassword" className="form__content__label">
          New password
        </label>
        <input
          type="password"
          id="newPassword"
          placeholder="Your new password"
          autoComplete="new-password"
          className="form__content__input"
          {...register('newPassword')}
        />
        <FieldError message={errors.newPassword?.message} />
        <FormStatus
          error={change.isError ? errorMessage(change.error) : null}
          success={change.isSuccess ? 'Your password is updated' : null}
        />
        <button
          type="submit"
          className="form__content__submit-btn"
          disabled={change.isPending}
        >
          Update your password
        </button>
      </form>
    </div>
  )
}
