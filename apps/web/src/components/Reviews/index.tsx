import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faStar } from '@fortawesome/free-solid-svg-icons'
import { useMe } from '../../hooks/useAuth'
import { useDeleteReview, useReviews, useSaveReview } from '../../hooks/useProducts'
import { FormStatus, errorMessage } from '../FormError'
import './reviews.scss'

const STARS = [1, 2, 3, 4, 5]

function Stars({ value }: { value: number }) {
  return (
    <span className="reviews__stars" role="img" aria-label={`${value} out of 5 stars`}>
      {STARS.map((n) => (
        <FontAwesomeIcon
          key={n}
          icon={faStar}
          className={n <= Math.round(value) ? 'is-on' : ''}
        />
      ))}
    </span>
  )
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' })

export default function Reviews({ productId }: { productId: string }) {
  const { data: user } = useMe()
  const [page, setPage] = useState(1)
  const { data, isLoading, isError } = useReviews(productId, page)
  const del = useDeleteReview(productId)
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <section id="reviews" className="reviews container" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="reviews__title">
        Reviews
      </h2>

      {isLoading && <p role="status">Loading reviews…</p>}
      {isError && <p role="alert">Could not load the reviews.</p>}

      {data && (
        <div className="reviews__layout">
          <div className="reviews__summary">
            {data.average !== null ? (
              <>
                <p className="reviews__average">
                  <strong>{data.average.toFixed(1)}</strong> / 5
                </p>
                <Stars value={data.average} />
                <p className="reviews__count">
                  {data.count} review{data.count === 1 ? '' : 's'}
                </p>
                <ul className="reviews__bars">
                  {[5, 4, 3, 2, 1].map((star) => (
                    <li key={star}>
                      <span>{star}★</span>
                      <span className="reviews__bar" aria-hidden="true">
                        <span
                          style={{
                            width: `${(data.distribution[star - 1]! / data.count) * 100}%`,
                          }}
                        />
                      </span>
                      <span>{data.distribution[star - 1]}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>No reviews yet.</p>
            )}
          </div>

          <div>
            {user ? (
              <ReviewForm
                productId={productId}
                defaultName={user.username ?? user.firstName ?? ''}
              />
            ) : (
              <p className="reviews__login">
                <Link to="/auth">Log in</Link> to write a review.
              </p>
            )}

            <ul className="reviews__list">
              {data.items.map((r) => (
                <li key={r._id} className="reviews__item">
                  <div className="reviews__head">
                    <Stars value={r.rating} />
                    <strong>{r.authorName}</strong>
                    <time dateTime={r.date}>{dateFormat.format(new Date(r.date))}</time>
                  </div>
                  <p className="reviews__comment">{r.comment}</p>
                  {(user?.isAdmin || user?._id === r.userId) && (
                    <button
                      type="button"
                      className="reviews__delete"
                      disabled={del.isPending}
                      onClick={() => del.mutate(r._id)}
                    >
                      {user?._id === r.userId ? 'Delete my review' : 'Delete (admin)'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {del.isError && <p role="alert">Could not delete the review.</p>}

            {pages > 1 && (
              <nav className="reviews__pager" aria-label="Review pages">
                <button
                  type="button"
                  className="btn"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span>
                  {page} / {pages}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function ReviewForm({
  productId,
  defaultName,
}: {
  productId: string
  defaultName: string
}) {
  const save = useSaveReview(productId)
  const [rating, setRating] = useState(0)
  const [name, setName] = useState(defaultName)
  const [comment, setComment] = useState('')
  const [needRating, setNeedRating] = useState(false)
  const [done, setDone] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (rating === 0) {
      setNeedRating(true)
      return
    }
    setNeedRating(false)
    save.mutate(
      { rating, comment: comment.trim(), authorName: name.trim() },
      {
        onSuccess: () => {
          setDone(true)
          setComment('')
          setRating(0)
        },
      },
    )
  }

  return (
    <form className="reviews__form" onSubmit={submit}>
      <h3>Write a review</h3>
      <p className="reviews__hint">
        One review per product: sending another one replaces yours.
      </p>
      <fieldset className="reviews__picker">
        <legend>Your rating</legend>
        {STARS.map((n) => (
          <label key={n} className={n <= rating ? 'is-on' : ''}>
            <input
              type="radio"
              name="rating"
              value={n}
              checked={rating === n}
              onChange={() => setRating(n)}
            />
            <FontAwesomeIcon icon={faStar} />
            <span className="visually-hidden">
              {n} star{n === 1 ? '' : 's'}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="form__content">
        <label className="form__content__label" htmlFor="review-name">
          Name shown
        </label>
        <input
          id="review-name"
          className="form__content__input"
          value={name}
          maxLength={40}
          required
          onChange={(e) => setName(e.target.value)}
        />
        <label className="form__content__label" htmlFor="review-comment">
          Your review
        </label>
        <textarea
          id="review-comment"
          className="form__content__input"
          rows={4}
          maxLength={1000}
          required
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <FormStatus
        error={
          needRating
            ? 'Pick a star rating.'
            : save.isError
              ? errorMessage(save.error)
              : null
        }
        success={done && save.isSuccess ? 'Thanks, your review is saved.' : null}
      />
      <button type="submit" className="btn btn--primary" disabled={save.isPending}>
        {save.isPending ? 'Saving…' : 'Send review'}
      </button>
    </form>
  )
}
