const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

// Service configuration
const PORT = 3002;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/orders';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001';

// Define the shape of an order document
const orderSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  productName: { type: String, required: true },
  quantity: { type: Number, required: true },
  totalPrice: { type: Number, required: true },
  status: { type: String, default: 'confirmed' },
  createdAt: { type: Date, default: Date.now }
});

const Order = mongoose.model('Order', orderSchema);

// Return all orders, newest first
app.get('/orders', async (req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 });
  res.json(orders);
});

app.post('/orders', async (req, res) => {
  try {
    const { productId, quantity } = req.body;

    // Validate required fields
    if (!productId || !quantity) {
      return res.status(400).json({ error: 'productId and quantity are required' });
    }

    // Call Product Service to check the product exists
    const productResponse = await fetch(`${PRODUCT_SERVICE_URL}/products/${productId}`);

    if (!productResponse.ok) {
      if (productResponse.status === 404) {
        return res.status(404).json({ error: 'Product not found' });
      }
      return res.status(502).json({ error: 'Failed to reach Product Service' });
    }

    const product = await productResponse.json();

    // Check there is enough stock available
    if (product.stock < quantity) {
      return res.status(400).json({ error: `Insufficient stock. Available: ${product.stock}` });
    }

    // Tell Product Service to reduce the stock
    const reduceResponse = await fetch(`${PRODUCT_SERVICE_URL}/products/${productId}/reduce-stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity })
    });

    if (!reduceResponse.ok) {
      return res.status(400).json({ error: 'Failed to reduce stock' });
    }

    // Save the confirmed order
    const order = new Order({
      productId,
      productName: product.name,
      quantity,
      totalPrice: product.price * quantity
    });
    await order.save();

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error: ' + error.message });
  }
});

// Health check endpoint for monitoring
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'order-service', uptime: process.uptime() });
});

// Connect to MongoDB and start the server
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Order Service connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`Order Service running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });