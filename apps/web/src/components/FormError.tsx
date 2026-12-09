export function FieldError({ message }: { message?: string }) {
  return message ? (
    <div className="form__content__error" role="alert">
      {message}
    </div>
  ) : null
}

export function FormStatus({
  error,
  success,
}: {
  error?: string | null
  success?: string | null
}) {
  if (error)
    return (
      <div className="form__content__error" role="alert">
        {error}
      </div>
    )
  if (success)
    return (
      <div className="form__content__success" role="status">
        {success}
      </div>
    )
  return null
}

export const errorMessage = (e: unknown): string =>
  e instanceof Error ? e.message : 'Something went wrong. Please try again.'
