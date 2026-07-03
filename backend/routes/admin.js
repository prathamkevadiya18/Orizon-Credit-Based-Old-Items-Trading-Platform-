const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Product = require('../models/Product');
const Trade = require('../models/Trade');
const Contact = require('../models/Contact');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, adminOnly);

// @route   GET /api/admin/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const [totalUsers, activeUsers, totalProducts, availableProducts, soldProducts, totalTrades, completedTrades, pendingTrades, unreadMessages] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ role: 'user', isActive: true }),
      Product.countDocuments(),
      Product.countDocuments({ status: 'available' }),
      Product.countDocuments({ status: 'sold' }),
      Trade.countDocuments(),
      Trade.countDocuments({ status: 'completed' }),
      Trade.countDocuments({ status: 'pending' }),
      Contact.countDocuments({ isRead: false })
    ]);

    const recentUsers = await User.find({ role: 'user' }, { sort: '-createdAt', limit: 5, select: '-password' });
    const recentTrades = await Trade.find({}, { populate: ['buyer', 'seller', 'product'], sort: '-createdAt', limit: 5 });
    const categoryStats = await Product.aggregate([
      { $match: {} },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      stats: { totalUsers, activeUsers, totalProducts, availableProducts, soldProducts, totalTrades, completedTrades, pendingTrades, unreadMessages },
      recentUsers,
      recentTrades,
      categoryStats
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, search, status } = req.query;
    const pageNum = Number(page);
    const limitNum = Number(limit);
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    // ✅ FIX: count alag (fast), data limit ke saath fetch karo
    const [total, users] = await Promise.all([
      User.countDocuments(search ? {} : query), // search ke liye full count zaroori hai
      User.find(query, { sort: '-createdAt', select: '-password', skip: (pageNum - 1) * limitNum, limit: limitNum })
    ]);

    res.json({
      success: true, users,
      pagination: { current: pageNum, pages: Math.ceil(total / limitNum), total }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/admin/users/:id/toggle
router.put('/users/:id/toggle', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    await User.findByIdAndUpdate(req.params.id, { isActive: !user.isActive });

    res.json({
      success: true,
      message: `User ${!user.isActive ? 'activated' : 'deactivated'} successfully.`,
      user: { id: user._id, isActive: !user.isActive }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/admin/users/:id/credits
router.put('/users/:id/credits', async (req, res) => {
  try {
    const { credits } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    await User.findByIdAndUpdate(req.params.id, { credits: Number(credits) });

    res.json({
      success: true,
      message: `Credits updated to ${credits}.`,
      user: { id: user._id, credits: Number(credits) }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/admin/products
router.get('/products', async (req, res) => {
  try {
    const { page = 1, limit = 20, search, status, category } = req.query;
    const pageNum = Number(page);
    const limitNum = Number(limit);
    const query = {};
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    if (status) query.status = status;
    if (category) query.category = category;

    // ✅ FIX: count + limited data fetch parallel me, populate sirf current page pe
    const simpleQuery = {};
    if (status) simpleQuery.status = status;
    if (category) simpleQuery.category = category;

    const [total, products] = await Promise.all([
      Product.countDocuments(simpleQuery),
      Product.find(query, { sort: '-createdAt', skip: (pageNum - 1) * limitNum, limit: limitNum, populate: true, populateFields: 'name email' })
    ]);

    res.json({
      success: true, products,
      pagination: { current: pageNum, pages: Math.ceil(total / limitNum), total }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/admin/products/:id/feature
router.put('/products/:id/feature', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    await Product.findByIdAndUpdate(req.params.id, { isFeatured: !product.isFeatured });

    res.json({ success: true, message: `Product ${!product.isFeatured ? 'featured' : 'unfeatured'}.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   DELETE /api/admin/products/:id
router.delete('/products/:id', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Product removed.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/admin/trades
router.get('/trades', async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const pageNum = Number(page);
    const limitNum = Number(limit);
    const query = {};
    if (status) query.status = status;

    // ✅ FIX: count + paginated fetch parallel, populate sirf current page pe
    const [total, trades] = await Promise.all([
      Trade.countDocuments(query),
      Trade.find(query, { populate: ['buyer', 'seller', 'product'], sort: '-createdAt', skip: (pageNum - 1) * limitNum, limit: limitNum })
    ]);

    res.json({
      success: true, trades,
      pagination: { current: pageNum, pages: Math.ceil(total / limitNum), total }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/admin/contacts
router.get('/contacts', async (req, res) => {
  try {
    const contacts = await Contact.find({}, { sort: '-createdAt' });
    res.json({ success: true, contacts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/admin/contacts/:id/read
router.put('/contacts/:id/read', async (req, res) => {
  try {
    await Contact.findByIdAndUpdate(req.params.id, { isRead: true });
    res.json({ success: true, message: 'Marked as read.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
