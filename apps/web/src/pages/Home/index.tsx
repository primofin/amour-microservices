import Page from '../../components/Page'
import Carousel from '../../components/Carousel'
import ProductList from '../../components/ProductList'
import './home.scss'

export default function Home({ title, category }: { title: string; category?: string }) {
  return (
    <Page title={title} className="home__wrapper">
      <div className="home__content">
        <Carousel />
        <ProductList category={category} />
      </div>
    </Page>
  )
}
