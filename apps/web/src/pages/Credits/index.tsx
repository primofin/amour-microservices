import { PHOTO_CREDITS } from '@amour/common/credits'
import Page from '../../components/Page'
import './credits.scss'

export default function Credits() {
  const entries = Object.values(PHOTO_CREDITS).sort((a, b) =>
    a.product.localeCompare(b.product),
  )
  return (
    <Page title="Photo credits | AMOUR">
      <main className="container credits">
        <h1 className="credits__title">Photo credits</h1>
        <p className="credits__intro">
          Some product pictures are free-licensed photos from Wikimedia Commons. Thank you
          to the photographers. The other products currently show placeholder images.
        </p>
        <ul className="credits__list">
          {entries.flatMap((entry) =>
            entry.photos.map((photo) => (
              <li key={photo.url} className="credits__item">
                <strong>{entry.product}</strong>:{' '}
                <a href={photo.source} target="_blank" rel="noreferrer">
                  {photo.title}
                </a>{' '}
                by {photo.author}, {photo.license}
              </li>
            )),
          )}
        </ul>
      </main>
    </Page>
  )
}
