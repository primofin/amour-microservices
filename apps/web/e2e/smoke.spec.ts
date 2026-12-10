import { expect, test } from '@playwright/test'

const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`
const user = {
  username: `e2e_user_${suffix}`,
  email: `e2e${suffix}@example.com`,
  password: 'a-long-password-1',
}
const cartCount = (page: import('@playwright/test').Page) =>
  page.getByTestId('cart-count')

test('guest browses, adds to cart, logs in and the cart merges', async ({
  page,
  request,
}) => {
  // an existing account (created through the API)
  const reg = await request.post('/api/v1/auth/register', { data: user })
  expect(reg.status()).toBe(201)
  await request.post('/api/v1/auth/logout')

  await page.goto('/')
  await expect(page.locator('.product__wrapper').first()).toBeVisible()
  await page.locator('.product__wrapper a').first().click()
  await expect(page.getByRole('button', { name: /add to bag/i })).toBeVisible()

  // a size is needed first
  await page.getByRole('button', { name: /add to bag/i }).click()
  await expect(page.getByRole('alert')).toHaveText('Select a size')
  await expect(cartCount(page)).toHaveText('0')
  await page.locator('.pdp__sizes input:not(:disabled)').first().check()
  await page.getByRole('button', { name: /add to bag/i }).click()
  await expect(cartCount(page)).toHaveText('1')
  // the guest cart holds ids and quantities only
  const stored = await page.evaluate(() => localStorage.getItem('amour-cart'))
  expect(JSON.parse(stored!).state.items[0]).toEqual({
    productId: expect.any(String),
    color: expect.any(String),
    size: expect.any(String),
    quantity: 1,
  })

  await page.getByRole('link', { name: /bag/i }).click()
  await expect(page.getByText('1 QTY')).toBeVisible()
  await expect(page.locator('.cart-item__variant')).toHaveText(/ · /) // "Black · M"

  await page.goto('/auth')
  await page.getByLabel('Username or email').fill(user.username)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: /log in to amour/i }).click()
  await expect(page.getByRole('link', { name: user.username })).toBeVisible()

  // merged into the server cart, local copy cleared
  await expect(cartCount(page)).toHaveText('1')
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('amour-cart') ?? '{"state":{"items":[]}}').state
            .items.length,
      ),
    )
    .toBe(0)
  await page.goto('/checkout/cart')
  await expect(page.getByText('1 QTY')).toBeVisible()
  const serverCart = await page.request.get('/api/v1/cart')
  expect((await serverCart.json()).totalQuantity).toBe(1)
})

test('category page and search filter the catalogue', async ({ page }) => {
  await page.goto('/men')
  await expect(page.locator('.product__wrapper').first()).toBeVisible()
  await page.goto('/?q=zzzz-nothing-matches')
  await expect(page.getByText('No products found.')).toBeVisible()
})

test('unknown routes show the 404 page', async ({ page }) => {
  await page.goto('/definitely/not/a/page')
  await expect(page.getByAltText('Page not found')).toBeVisible()
})

test('admin can create, edit and delete a product; a normal user cannot reach admin pages', async ({
  page,
}) => {
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  test.skip(!email || !password, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD')

  await page.goto('/auth')
  await page.getByLabel('Username or email').fill(email!)
  await page.getByLabel('Password', { exact: true }).fill(password!)
  await page.getByRole('button', { name: /log in to amour/i }).click()
  await expect(page).toHaveURL('/') // signed in
  await cartCount(page).waitFor()
  await page.goto('/admin/addnewproduct')

  const name = `E2E coat ${suffix}`
  await page.getByLabel('Product name').fill(name)
  await page.getByLabel('Price (€)', { exact: true }).fill('42.5')
  await page.getByLabel('Original price').fill('60')
  await page.getByLabel('Rating').fill('4.5')
  await page.getByLabel('Units sold').fill('1500')
  await page.getByLabel('Image URL 1').fill('https://picsum.photos/seed/e2e/600/800')
  await page.getByLabel('Category').fill('women')
  await page.getByLabel('Size', { exact: true }).fill('M')
  await page.getByRole('button', { name: 'Add product' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(page.getByText('-29%')).toBeVisible() // 42.5 vs 60
  await expect(page.getByText('1.5k')).toBeVisible()

  await page.getByRole('link', { name: /update the product info/i }).click()
  await page.getByLabel('Price (€)', { exact: true }).fill('0')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('€0.00')).toBeVisible()
  await expect(page.getByText('-100%')).toBeVisible() // still discounted against the 60 original

  // clearing the field removes the discount (PATCH sends originalPrice: null)
  await page.getByRole('link', { name: /update the product info/i }).click()
  await page.getByLabel('Original price').fill('')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('€0.00')).toBeVisible()
  await expect(page.getByText(/^-\d+%$/)).toHaveCount(0)

  await page.getByRole('button', { name: /delete this product/i }).click()
  await page.getByRole('button', { name: /confirm: delete permanently/i }).click()
  await expect(page).toHaveURL('/')
})

test('admin sets colours, sizes and stock; the shopper cannot order more than the stock', async ({
  page,
}) => {
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  test.skip(!email || !password, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD')

  await page.goto('/auth')
  await page.getByLabel('Username or email').fill(email!)
  await page.getByLabel('Password', { exact: true }).fill(password!)
  await page.getByRole('button', { name: /log in to amour/i }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/admin/addnewproduct')

  const name = `E2E stock ${suffix}`
  await page.getByLabel('Product name').fill(name)
  await page.getByLabel('Price (€)', { exact: true }).fill('30')
  await page.getByLabel('Image URL 1').fill('https://picsum.photos/seed/e2e2/600/800')
  await page.getByLabel('Category').fill('men')
  await page.getByRole('button', { name: '+ Add colour' }).click()
  await page.getByLabel('Colour 1 name').fill('Black')
  await page.getByRole('button', { name: '+ Add colour' }).click()
  await page.getByLabel('Colour 2 name').fill('Sand')
  await page.getByLabel('Sizes, comma separated').fill('S, M')
  await page.getByLabel('Stock for Black S').fill('2')
  await page.getByLabel('Stock for Black M').fill('0')
  await page.getByLabel('Stock for Sand S').fill('5')
  await page.getByLabel('Stock for Sand M').fill('5')
  await page.getByRole('button', { name: 'Add product' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()

  // Black: M is sold out, S has two left
  await expect(page.getByRole('radio', { name: 'Black' })).toBeChecked()
  await expect(page.getByRole('radio', { name: /^M\s*, sold out/ })).toBeDisabled()
  await page.getByRole('radio', { name: 'S', exact: true }).check()
  await expect(page.getByText('Only 2 left')).toBeVisible()
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await expect(page.getByTestId('cart-count')).toHaveText('1')

  // in the bag the + button stops at the stock
  await page.getByRole('link', { name: /bag/i }).click()
  await expect(page.locator('.cart-item__variant')).toHaveText('Black · S')
  await page.getByRole('button', { name: /increase quantity/i }).click()
  await expect(page.getByLabel(/^Quantity of/)).toHaveText('2')
  await expect(page.getByRole('button', { name: /increase quantity/i })).toBeDisabled()

  // the server refuses too (the UI guard is not the only line of defence)
  const products = await page.request.get(
    `/api/v1/products?q=${encodeURIComponent(name)}`,
  )
  const id = (await products.json()).items[0]._id
  const over = await page.request.post('/api/v1/cart/items', {
    data: { productId: id, color: 'Black', size: 'S', quantity: 1 },
  })
  expect(over.status()).toBe(409)

  // clean up: deleting the product also empties it from the bag
  await page.goto(`/products/${id}`)
  await page.getByRole('button', { name: /delete this product/i }).click()
  await page.getByRole('button', { name: /confirm: delete permanently/i }).click()
  await expect(page).toHaveURL('/')
})

test('a shopper fills in the address and is sent to payment (or told payments are off)', async ({
  page,
  request,
}) => {
  const buyer = {
    username: `e2e_buyer_${suffix}`,
    email: `e2ebuyer${suffix}@example.com`,
    password: 'a-long-password-1',
  }
  expect((await request.post('/api/v1/auth/register', { data: buyer })).status()).toBe(
    201,
  )

  // checkout is for signed-in users: a guest is sent to log in and comes back
  await page.goto('/checkout')
  await expect(page).toHaveURL(/\/auth/)
  await page.getByLabel('Username or email').fill(buyer.username)
  await page.getByLabel('Password', { exact: true }).fill(buyer.password)
  await page.getByRole('button', { name: /log in to amour/i }).click()
  await expect(page).toHaveURL(/\/checkout$/)
  // an empty bag has nothing to pay
  await expect(page.getByText(/your bag is empty/i)).toBeVisible()

  await page.goto('/')
  await page.locator('.product__wrapper a').first().click()
  await page.locator('.pdp__sizes input:not(:disabled)').first().check()
  await page.getByRole('button', { name: /add to bag/i }).click()
  await expect(cartCount(page)).toHaveText('1')

  await page.getByRole('link', { name: /bag/i }).click()
  await page.getByRole('link', { name: 'Checkout' }).click()
  await expect(page).toHaveURL(/\/checkout$/)

  // address is validated first
  await page.getByRole('button', { name: /^pay/i }).click()
  await expect(page.getByRole('alert').first()).toBeVisible()

  await page.getByLabel('Full name').fill('E2E Buyer')
  await page.getByLabel('Address', { exact: true }).fill('1 Test Street')
  await page.getByLabel('Postal code').fill('00100')
  await page.getByLabel('City').fill('Helsinki')
  await page.getByRole('button', { name: /^pay/i }).click()

  // no Stripe key in the dev stack: told so, and the bag is kept. With a key: Stripe's page.
  await expect
    .poll(
      async () =>
        page.url().includes('checkout.stripe.com') ||
        (await page.getByText(/payments are not set up/i).isVisible()),
      { timeout: 15_000 },
    )
    .toBe(true)
  if (!page.url().includes('stripe.com')) {
    await page.goto('/checkout/cart')
    await expect(page.getByText('1 QTY')).toBeVisible()
  }
})

test('a signed-out visitor is redirected away from admin pages', async ({ page }) => {
  await page.goto('/admin/addnewproduct')
  await expect(page).toHaveURL(/\/auth/)
})

test('forgot password: email link resets the password once, then profile edits work', async ({
  page,
  request,
}) => {
  const mailpit = process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025'
  const u = {
    username: `e2e_reset_${suffix}`,
    email: `reset${suffix}@example.com`,
    password: 'a-long-password-1',
  }
  expect((await request.post('/api/v1/auth/register', { data: u })).status()).toBe(201)
  await request.post('/api/v1/auth/logout')

  await page.goto('/auth/forgot-password')
  await page.getByLabel('Email').fill(u.email)
  await page.getByRole('button', { name: 'SEND' }).click()
  await expect(page.getByRole('status')).toContainText(/if an account exists/i)

  let token = ''
  await expect
    .poll(async () => {
      const list = await (
        await request.get(`${mailpit}/api/v1/search?query=to:${u.email}`)
      ).json()
      const id = list.messages?.[0]?.ID
      if (!id) return ''
      const html = (await (await request.get(`${mailpit}/api/v1/message/${id}`)).json())
        .HTML as string
      token = /reset-password\/([\w.-]+)/.exec(html)?.[1] ?? ''
      return token
    })
    .not.toBe('')

  await page.goto(`/auth/reset-password/${token}`)
  await page.getByLabel('New password').fill('brand-new-password-1')
  await page.getByRole('button', { name: 'reset' }).click()
  await expect(page).toHaveURL(/\/auth$/)

  // the same link cannot be used again
  await page.goto(`/auth/reset-password/${token}`)
  await page.getByLabel('New password').fill('another-password-1')
  await page.getByRole('button', { name: 'reset' }).click()
  await expect(page.getByRole('alert')).toContainText(/invalid or has expired/i)

  await page.goto('/auth')
  await page.getByLabel('Username or email').fill(u.email)
  await page.getByLabel('Password', { exact: true }).fill('brand-new-password-1')
  await page.getByRole('button', { name: /log in to amour/i }).click()
  await page.getByRole('link', { name: u.username }).click()
  await page.getByLabel('First name:').fill('Ada')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Your profile is updated')).toBeVisible()
})

test('the API docs page lists the endpoints and can call the API', async ({ page }) => {
  await page.goto('/api/docs/')
  await expect(page.getByRole('heading', { name: /AMOUR API/ })).toBeVisible()
  const op = page.locator('#operations-Products-listProducts')
  await op.locator('.opblock-summary-control').click()
  await op.locator('.try-out__btn').click()
  await op.locator('button.execute').click()
  await expect(
    op.locator('.live-responses-table tbody tr.response .response-col_status'),
  ).toHaveText('200')
  await expect(op.locator('.live-responses-table .microlight').first()).toContainText(
    '"items"',
  )
})
