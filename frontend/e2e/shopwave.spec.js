import { test, expect } from '@playwright/test'

test.describe('ShopWave Customer Journey E2E', () => {
  test('customer logs in, browses products, updates cart, checks out, and views order', async ({ page }) => {
    let cartItems = []
    let orders = []

    // Mock backend API endpoints cleanly with realistic test payloads
    await page.route('**/api/**', async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      const path = url.pathname

      if (path === '/api/auth/login' && req.method() === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            access_token: 'e2e-test-jwt',
            token_type: 'bearer',
            user: { id: 1, name: 'E2E User', email: 'e2e@shopwave.test', is_admin: false },
          }),
        })
      }

      if (path === '/api/categories') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              id: 1,
              name: 'Electronics',
              slug: 'electronics',
              image_url: 'https://picsum.photos/seed/cat-electronics/600/400',
              description: 'Audio & tech',
              product_count: 1,
            },
          ]),
        })
      }

      if (path === '/api/products/categories') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '["Electronics"]' })
      }

      if (path === '/api/products' && req.method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              {
                id: 1,
                name: 'Studio Headphones',
                description: 'Crisp studio sound',
                price: '60.00',
                category: 'Electronics',
                image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300',
                stock: 5,
                rating: '4.8',
                review_count: 12,
                created_at: '2026-11-26T00:00:00Z',
              },
            ],
            total: 1,
            page: 1,
            pages: 1,
            limit: 20,
          }),
        })
      }

      if (path === '/api/cart' && req.method() === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(cartItems) })
      }

      if (path === '/api/cart' && req.method() === 'POST') {
        cartItems = [
          {
            id: 101,
            product_id: 1,
            quantity: 1,
            product: {
              id: 1,
              name: 'Studio Headphones',
              price: '60.00',
              category: 'Electronics',
              image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300',
            },
          },
        ]
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(cartItems[0]) })
      }

      if (path === '/api/cart' && req.method() === 'DELETE') {
        cartItems = []
        return route.fulfill({ status: 204, body: '' })
      }

      if (path === '/api/orders/saved-address' && req.method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ name: 'E2E User' }),
        })
      }

      if (path === '/api/orders/quote' && req.method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            payment_method: 'razorpay',
            subtotal: '60.00',
            shipping: '99.00',
            tax: '4.80',
            cod_fee: '0.00',
            total: '163.80',
            cod_available: true,
            cod_message: null,
            razorpay_enabled: true,
            can_checkout: true,
            lines: [],
            issues: [],
          }),
        })
      }

      if (path === '/api/payment/create-order' && req.method() === 'POST') {
        const body = req.postDataJSON()
        const addr = body.shipping_address
        const newOrder = {
          id: 501,
          total_amount: '163.80',
          status: 'awaiting_payment',
          payment_status: 'pending',
          payment_method: 'razorpay',
          razorpay_order_id: 'order_RzpE2E501',
          shipping_name: addr.name,
          shipping_phone: addr.phone,
          shipping_address: addr.address,
          shipping_city: addr.city,
          shipping_state: addr.state,
          shipping_zip: addr.pincode,
          created_at: '2026-11-26T10:00:00Z',
          items: [
            {
              id: 1,
              product_id: 1,
              quantity: 1,
              unit_price: '60.00',
              product: { id: 1, name: 'Studio Headphones', image_url: '' },
            },
          ],
        }
        orders = [newOrder]
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            order_id: 501,
            razorpay_order_id: 'order_RzpE2E501',
            amount: 16380,
            currency: 'INR',
            key_id: 'rzp_test_e2e_key',
            subtotal: '60.00',
            shipping: '99.00',
            tax: '4.80',
            total: '163.80',
            customer_name: addr.name,
            customer_email: 'e2e@shopwave.test',
            customer_phone: addr.phone,
          }),
        })
      }

      if (path === '/api/payment/verify' && req.method() === 'POST') {
        if (orders.length > 0) {
          orders[0].status = 'processing'
          orders[0].payment_status = 'paid'
        }
        cartItems = []
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            verified: true,
            order_id: 501,
            order_status: 'confirmed',
            payment_status: 'paid',
            razorpay_order_id: 'order_RzpE2E501',
            razorpay_payment_id: 'pay_e2e_1',
            total_amount: '163.80',
          }),
        })
      }

      if (path === '/api/orders/cod' && req.method() === 'POST') {
        const body = req.postDataJSON()
        const addr = body.shipping_address
        const newOrder = {
          id: 502,
          order_id: 502,
          total_amount: '212.80',
          cod_fee: '49.00',
          status: 'processing',
          order_status: 'confirmed',
          payment_status: 'pending',
          payment_method: 'cod',
          shipping_name: addr.name,
          shipping_phone: addr.phone,
          shipping_address: addr.address,
          shipping_city: addr.city,
          shipping_state: addr.state,
          shipping_zip: addr.pincode,
          created_at: '2026-11-26T10:00:00Z',
          items: [
            {
              id: 1,
              product_id: 1,
              quantity: 1,
              unit_price: '60.00',
              product: { id: 1, name: 'Studio Headphones', image_url: '' },
            },
          ],
        }
        orders = [newOrder]
        cartItems = []
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(newOrder) })
      }

      if (path === '/api/orders/checkout' && req.method() === 'POST') {
        const body = req.postDataJSON()
        const newOrder = {
          id: 501,
          total_amount: '60.00',
          status: 'awaiting_payment',
          payment_status: 'pending',
          shipping_name: body.shipping_name,
          shipping_address: body.shipping_address,
          shipping_city: body.shipping_city,
          shipping_zip: body.shipping_zip,
          created_at: '2026-11-26T10:00:00Z',
          items: [
            {
              id: 1,
              product_id: 1,
              quantity: 1,
              unit_price: '60.00',
              product: { id: 1, name: 'Studio Headphones', image_url: '' },
            },
          ],
        }
        orders = [newOrder]
        cartItems = []
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(newOrder) })
      }

      if (path === '/api/orders/501' && req.method() === 'GET') {
        if (orders.length === 0) {
          return route.fulfill({ status: 404, contentType: 'application/json', body: '{"detail":"Order not found"}' })
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(orders[0]) })
      }

      if (path === '/api/orders/me' && req.method() === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(orders) })
      }

      if (path.endsWith('/ws-ticket')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ticket":"e2e-ws-ticket"}' })
      }

      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    })

    // Stub Razorpay Checkout script/modal in the browser before checkout
    await page.addInitScript(() => {
      window.Razorpay = function MockRazorpay(opts) {
        this.open = () => {
          setTimeout(() => {
            opts.handler({
              razorpay_order_id: opts.order_id,
              razorpay_payment_id: 'pay_e2e_1',
              razorpay_signature: 'sig_e2e_1',
            })
          }, 10)
        }
        this.on = () => {}
      }
    })

    // 1. Login
    await page.goto('/login')
    await page.fill('#login-email', 'e2e@shopwave.test')
    await page.fill('#login-password', 'Password123!')
    await page.click('#login-submit-btn')
    await expect(page).toHaveURL(/\/$/)

    // 2. Browse catalog and add to cart
    await page.goto('/products')
    await expect(page.getByText('Studio Headphones')).toBeVisible()
    await page.click('#add-to-cart-1')

    // 3. View cart and proceed to checkout
    await page.goto('/cart')
    await expect(page.getByText('₹60').first()).toBeVisible()
    await page.click('#checkout-btn')
    await expect(page).toHaveURL(/\/checkout/)

    // 4. Fill shipping details & place order
    await page.fill('#shipping-name', 'E2E User')
    await page.fill('#shipping-phone', '9876543210')
    await page.fill('#shipping-address', '100 Test Blvd')
    await page.fill('#shipping-city', 'Mumbai')
    await page.selectOption('#shipping-state', 'Maharashtra')
    await page.fill('#shipping-zip', '400001')
    await page.click('#place-order-btn')

    // 5. Verify /order-success/:id confirmation page and /orders history page
    await expect(page).toHaveURL(/\/order-success\/501/)
    await expect(page.getByText(/Payment Successful — Order Confirmed!/i)).toBeVisible()
    await page.click('#view-all-orders-btn')
    await expect(page).toHaveURL(/\/orders$/)
    await page.reload()
    await expect(page).toHaveURL(/\/orders$/)
    await expect(page.getByText('Processing')).toBeVisible()
  })
})
