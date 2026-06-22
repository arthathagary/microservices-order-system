const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();

// Port the gateway listens on
const PORT = 3000;
// URLs for the backend services (overridden by environment variables in Docker)
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001';
const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://localhost:3002';

// Log every incoming request before routing it
app.use((req, res, next) => {
  console.log(`[Gateway] ${req.method} ${req.url} -> routing...`);
  next();
});

// Forward any request starting with /api/products to the Product Service
app.use(createProxyMiddleware({
  pathFilter: '/api/products',
  target: PRODUCT_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/products': '/products' }
}));

// Forward any request starting with /api/orders to the Order Service
app.use(createProxyMiddleware({
  pathFilter: '/api/orders',
  target: ORDER_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/orders': '/orders' }
}));

// Root endpoint listing available routes
app.get('/', (req, res) => {
  res.json({
    service: 'API Gateway',
    routes: {
      products: '/api/products',
      orders: '/api/orders'
    }
  });
});

// Start the gateway server
app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});