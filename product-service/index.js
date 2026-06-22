const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

// Port and database connection string (overridable via environment variable)
const PORT = 3001;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/products';

// Define the product data model
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  stock: { type: Number, required: true, default: 0 },
  description: { type: String, default: '' }
});

const Product = mongoose.model('Product', productSchema);

// GET all products
app.get('/products', async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

// GET a single product by ID
app.get('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (error) {
    res.status(400).json({ error: 'Invalid product ID' });
  }
});

// POST a new product
app.post('/products', async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// PATCH reduce stock (called by Order Service when placing orders)
app.patch('/products/:id/reduce-stock', async (req, res) => {
  try {
    const { quantity } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    if (product.stock < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }
    product.stock -= quantity;
    await product.save();
    res.json(product);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'product-service', uptime: process.uptime() });
});

// Insert sample products if the database is empty
async function seedProducts() {
  const count = await Product.countDocuments();
  if (count === 0) {
    await Product.insertMany([
      { name: 'Mechanical Keyboard', price: 89.99, stock: 50, description: 'RGB backlit mechanical keyboard' },
      { name: 'Wireless Mouse', price: 34.99, stock: 100, description: 'Ergonomic wireless mouse' },
      { name: 'USB-C Hub', price: 49.99, stock: 75, description: '7-port USB-C hub with HDMI' }
    ]);
    console.log('Seed data inserted');
  }
}

// Connect to MongoDB, seed data, then start the server
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Product Service connected to MongoDB');
    return seedProducts();
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Product Service running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });