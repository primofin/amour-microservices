import { useSearchParams } from 'react-router'
import Page from '../../components/Page'
import Hero from '../../components/Hero'
import ProductRail from '../../components/ProductRail'
import CategoryTiles from '../../components/CategoryTiles'
import ProductList from '../../components/ProductList'
import { LISTING_COPY } from '../../lib/config'
import './home.scss'

interface Props {
  title: string
  /** product category filter (women / men / kids) */
  category?: string
  /** the storefront landing page: hero, rails and tiles above the full catalogue */
  landing?: boolean
  /** key into LISTING_COPY for pages that are not a category (e.g. "newin") */
  copy?: string
}

export default function Home({ title, category, landing = false, copy }: Props) {
  const [params] = useSearchParams()
  // searching, sorting or paging goes straight to results instead of the marketing sections
  const filtering = Boolean(params.get('q') || params.get('sort') || params.get('page'))
  const showLanding = landing && !filtering
  const text = LISTING_COPY[category ?? copy ?? 'all']!

  return (
    <Page title={title} className="home__wrapper">
      <main className="home__content">
        {showLanding && <Hero />}
        <div className="container">
          {showLanding && (
            <>
              <ProductRail title="New in" to="/newin" />
              <ProductRail title="Best sellers" to="/?sort=sold" sort="sold" />
              <CategoryTiles />
            </>
          )}
          <ProductList
            category={category}
            title={showLanding ? 'All products' : text.title}
            text={showLanding ? undefined : text.text}
            headingLevel={showLanding ? 'section' : 'page'}
          />
        </div>
      </main>
    </Page>
  )
}
