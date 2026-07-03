const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Product = require('../models/Product');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route   GET /api/products
router.get('/', async (req, res) => {
  try {
    const {
      page = 1, limit = 12, category, condition, search, sort = '-createdAt', minPrice, maxPrice
    } = req.query;

    const query = { status: 'available' };

    if (category && category !== 'All') query.category = category;
    if (condition) query.condition = condition;

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    if (minPrice || maxPrice) {
      query.creditPrice = {};
      if (minPrice) query.creditPrice.$gte = Number(minPrice);
      if (maxPrice) query.creditPrice.$lte = Number(maxPrice);
    }

    // Use countDocuments to avoid extremely heavy N+1 fetches across the full DB
    const total = await Product.countDocuments(query);
    const skip = (Number(page) - 1) * Number(limit);

    // Apply pagination at model layer so it only fetches and populates 10 products
    const products = await Product.find(query, { 
      sort, 
      skip, 
      limit: Number(limit), 
      populate: true, 
      populateFields: 'name city rating totalTrades' 
    });

    res.json({
      success: true,
      products,
      pagination: { current: Number(page), pages: Math.ceil(total / Number(limit)), total }
    });
  } catch (error) {
    console.error('Products list error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/products/featured
router.get('/featured', async (req, res) => {
  try {
    let products = await Product.find(
      { status: 'available', isFeatured: true },
      { sort: '-createdAt', limit: 8, populate: true, populateFields: 'name city rating totalTrades' }
    );

    if (products.length < 8) {
      const needed = 8 - products.length;
      const existingIds = products.map(p => p._id);
      // ✅ FIX: limit lagaya — pehle POORI collection fetch ho rahi thi
      const more = await Product.find(
        { status: 'available' },
        { sort: '-createdAt', limit: needed + existingIds.length, populate: true, populateFields: 'name city rating totalTrades' }
      );
      const filtered = more.filter(p => !existingIds.includes(p._id)).slice(0, needed);
      products.push(...filtered);
    }

    res.json({ success: true, products });
  } catch (error) {
    console.error('Featured error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/products/my
router.get('/my', protect, async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user._id }, { 
      sort: '-createdAt',
      populate: true,
      populateFields: 'name city rating totalTrades'
    });

    // Populate buyer details for sold listings so the frontend gets them immediately
    for (let product of products) {
      if (product.status === 'sold' && product.buyer) {
        const buyerId = (product.buyer && typeof product.buyer === 'object') ? product.buyer._id : product.buyer;
        if (buyerId) {
          const buyer = await User.findByIdSafe(buyerId);
          if (buyer) {
            product.buyer = {
              _id: buyer._id, name: buyer.name, city: buyer.city,
              state: buyer.state, pincode: buyer.pincode,
              address: buyer.address, phone: buyer.phone,
              rating: buyer.rating, totalTrades: buyer.totalTrades,
              avatar: buyer.avatar
            };
          }
        }
      }
    }

    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/products/categories/stats
router.get('/categories/stats', async (req, res) => {
  try {
    const stats = await Product.aggregate([
      { $match: { status: 'available' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    res.json({ success: true, stats });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Populate seller
    const sellerId = (product.seller && typeof product.seller === 'object') ? product.seller._id : product.seller;
    if (sellerId) {
      const seller = await User.findByIdSafe(sellerId);
      if (seller) {
        product.seller = {
          _id: seller._id, name: seller.name, city: seller.city,
          rating: seller.rating, totalTrades: seller.totalTrades,
          avatar: seller.avatar, createdAt: seller.createdAt
        };
      }
    }

    // Populate buyer (for sold products)
    const buyerId = (product.buyer && typeof product.buyer === 'object') ? product.buyer._id : product.buyer;
    if (buyerId) {
      const buyer = await User.findByIdSafe(buyerId);
      if (buyer) {
        product.buyer = {
          _id: buyer._id, name: buyer.name, city: buyer.city,
          state: buyer.state, pincode: buyer.pincode,
          address: buyer.address, phone: buyer.phone,
          rating: buyer.rating, totalTrades: buyer.totalTrades,
          avatar: buyer.avatar
        };
      }
    }

    // Increment views
    Product.findByIdAndUpdate(req.params.id, { views: (product.views || 0) + 1 }).catch(() => { });

    res.json({ success: true, product });
  } catch (error) {
    console.error('Product detail error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   POST /api/products
router.post('/', protect, [
  body('title').trim().isLength({ min: 3, max: 100 }),
  body('description').trim().isLength({ min: 10, max: 1000 }),
  body('category').isIn(['Electronics', 'Furniture', 'Clothing', 'Books', 'Vehicles', 'Sports', 'Home & Garden', 'Toys', 'Music', 'Other']),
  body('condition').isIn(['Like New', 'Good', 'Fair', 'Used']),
  body('creditPrice').isInt({ min: 1 }),
  body('location').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    if (req.user.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Admin cannot sell products.' });
    }

    const { title, description, category, condition, creditPrice, location, images: rawImages } = req.body;

    // Validate base64 images
    let images = [];
    if (Array.isArray(rawImages)) {
      const allowedPrefixes = ['data:image/jpeg;base64,', 'data:image/jpg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,'];
      images = rawImages.filter(img => typeof img === 'string' && allowedPrefixes.some(p => img.startsWith(p))).slice(0, 4);
    }

    const product = await Product.create({
      title, description, category, condition,
      creditPrice: Number(creditPrice),
      images,
      seller: req.user._id,
      location: location || req.user.city || ''
    });

    res.status(201).json({ success: true, product, message: 'Product listed successfully!' });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/products/:id
router.put('/:id', protect, async (req, res) => {
  try {
    let product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (product.seller !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    const updates = {};
    const allowedFields = ['title', 'description', 'category', 'condition', 'creditPrice', 'location', 'status'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    // Handle base64 images
    if (Array.isArray(req.body.images)) {
      const allowedPrefixes = ['data:image/jpeg;base64,', 'data:image/jpg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,'];
      updates.images = req.body.images.filter(img => typeof img === 'string' && allowedPrefixes.some(p => img.startsWith(p))).slice(0, 4);
    }

    product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true });
    res.json({ success: true, product, message: 'Product updated.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   DELETE /api/products/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (product.seller !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Product deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
