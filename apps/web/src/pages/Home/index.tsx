import Page from '../../components/Page'
import Carousel from '../../components/Carousel'
import CategoryGrid from '../../components/CategoryGrid'
import ProductList from '../../components/ProductList'
import './home.scss'

export default function Home({ title, category }: { title: string; category?: string }) {
  return (
    <Page title={title} className="home__wrapper">
      <main className="container home__content">
        {/* banner and shortcuts belong to the storefront home only, not category pages */}
        {!category && (
          <>
            <Carousel />
            <CategoryGrid />
          </>
        )}
        <ProductList category={category} />
      </main>
    </Page>
  )
}
