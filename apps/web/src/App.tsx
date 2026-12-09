import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'
import CartSync from './components/CartSync'
import AppRoutes from './routes'

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  })

export default function App({ client = createQueryClient() }: { client?: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <CartSync />
        <div className="app-wrapper">
          <AppRoutes />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
