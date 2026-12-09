import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '../../api/auth'
import type { User } from '../../api/types'
import { ME_KEY } from '../../hooks/useAuth'
import { emptyToUndefined, profileFormSchema, type ProfileForm } from '../../lib/schemas'
import { FieldError, FormStatus, errorMessage } from '../FormError'
import './userDataForm.scss'

export default function UserDataForm({ user }: { user: User }) {
  const qc = useQueryClient()
  const save = useMutation({
    mutationFn: (v: ProfileForm) =>
      usersApi.update(user._id, {
        email: v.email,
        firstName: emptyToUndefined(v.firstName ?? ''),
        lastName: emptyToUndefined(v.lastName ?? ''),
      }),
    onSuccess: ({ user: updated }) => qc.setQueryData(ME_KEY, updated),
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      email: user.email,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
    },
  })

  return (
    <div className="personal__form">
      <div className="form__title personal__form__title">my data </div>
      <form
        className="form__content personal__form__content"
        onSubmit={handleSubmit((v) => save.mutate(v))}
        noValidate
      >
        <label htmlFor="email" className="form__content__label">
          Email:
        </label>
        <input
          id="email"
          type="email"
          className="form__content__input"
          {...register('email')}
        />
        <FieldError message={errors.email?.message} />
        <label htmlFor="firstName" className="form__content__label">
          First name:
        </label>
        <input
          id="firstName"
          placeholder="first name"
          className="form__content__input"
          {...register('firstName')}
        />
        <FieldError message={errors.firstName?.message} />
        <label htmlFor="lastName" className="form__content__label">
          Last name:
        </label>
        <input
          id="lastName"
          placeholder="last name"
          className="form__content__input"
          {...register('lastName')}
        />
        <FieldError message={errors.lastName?.message} />
        <FormStatus
          error={save.isError ? errorMessage(save.error) : null}
          success={save.isSuccess ? 'Your profile is updated' : null}
        />
        <button
          type="submit"
          className="form__content__submit-btn"
          disabled={save.isPending}
        >
          Save changes
        </button>
      </form>
    </div>
  )
}
