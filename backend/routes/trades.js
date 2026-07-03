const express = require('express');
const router = express.Router();
const Trade = require('../models/Trade');
const Product = require('../models/Product');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route   POST /api/trades
router.post('/', protect, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Admin cannot buy products.' });
    }

    const { productId, message } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (product.status !== 'available') {
      return res.status(400).json({ success: false, message: 'Product is no longer available.' });
    }

    // Can't buy own product
    const sellerId = (product.seller && typeof product.seller === 'object') ? product.seller._id : product.seller;
    if (sellerId === req.user._id) {
      return res.status(400).json({ success: false, message: 'You cannot buy your own product.' });
    }

    const [buyer, existingPendingTrade] = await Promise.all([
      User.findById(req.user._id),
      Trade.findFirst({ product: productId, buyer: req.user._id, status: 'pending' })
    ]);

    if (!buyer) {
      return res.status(404).json({ success: false, message: 'Buyer account not found.' });
    }

    if ((Number(buyer.credits) || 0) < (Number(product.creditPrice) || 0)) {
      return res.status(400).json({
        success: false,
        message: `Not enough credits. You have ${buyer.credits} credits but need ${product.creditPrice}.`
      });
    }

    // Check existing pending trade
    if (existingPendingTrade) {
      return res.status(400).json({ success: false, message: 'You already have a pending request for this product.' });
    }

    const trade = await Trade.create({
      product: productId,
      productName: product.title,
      buyer: req.user._id,
      seller: sellerId,
      creditAmount: product.creditPrice,
      message: message || ''
    });

    res.status(201).json({ success: true, trade, message: 'Trade request sent to seller!' });
  } catch (error) {
    console.error('Trade create error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/trades/status/:productId
router.get('/status/:productId', protect, async (req, res) => {
  try {
    const { productId } = req.params;
    if (!productId) {
      return res.status(400).json({ success: false, message: 'Product ID is required.' });
    }

    const [pendingTrade, completedTrade] = await Promise.all([
      Trade.findFirst({ product: productId, buyer: req.user._id, status: 'pending' }),
      Trade.findFirst({ product: productId, buyer: req.user._id, status: 'completed' })
    ]);

    if (pendingTrade) {
      return res.json({ success: true, hasTrade: true, status: 'pending' });
    }

    if (completedTrade) {
      return res.json({ success: true, hasTrade: true, status: 'completed' });
    }

    return res.json({ success: true, hasTrade: false, status: null });
  } catch (error) {
    console.error('Trade status error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   GET /api/trades/my
router.get('/my', protect, async (req, res) => {
  try {
    const { type = 'all' } = req.query;

    let query = {};
    if (type === 'buying') {
      query = { buyer: req.user._id };
    } else if (type === 'selling') {
      query = { seller: req.user._id };
    } else {
      query = { $or: [{ buyer: req.user._id }, { seller: req.user._id }] };
    }

    const trades = await Trade.find(query, {
      populate: ['product', 'buyer', 'seller'],
      sort: '-createdAt'
    });

    res.json({ success: true, trades });
  } catch (error) {
    console.error('My trades error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/trades/:id/accept
router.put('/:id/accept', protect, async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id);
    if (!trade) {
      return res.status(404).json({ success: false, message: 'Trade not found.' });
    }

    // Compare seller IDs as strings
    const tradeSeller = String(trade.seller).trim();
    const currentUser = String(req.user._id).trim();

    if (tradeSeller !== currentUser) {
      return res.status(403).json({ success: false, message: 'Only the seller can accept.' });
    }

    if (trade.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Trade is no longer pending.' });
    }

    // Check buyer credits
    const buyer = await User.findById(trade.buyer);
    if (!buyer || buyer.credits < trade.creditAmount) {
      await Trade.findByIdAndUpdate(req.params.id, { status: 'cancelled' });
      return res.status(400).json({ success: false, message: 'Buyer no longer has enough credits. Trade cancelled.' });
    }

    // Transfer credits using direct updates (avoid password issues)
    const tradeAmount = Number(trade.creditAmount) || 0;
    const buyerCredits = Number(buyer.credits) || 0;

    await User.findByIdAndUpdate(trade.buyer, {
      credits: buyerCredits - tradeAmount,
      totalTrades: (buyer.totalTrades || 0) + 1
    });

    const seller = await User.findById(trade.seller);
    await User.findByIdAndUpdate(trade.seller, {
      credits: (Number(seller.credits) || 0) + tradeAmount,
      totalTrades: (seller.totalTrades || 0) + 1
    });

    // Update trade status to completed
    await Trade.findByIdAndUpdate(req.params.id, { status: 'completed', completedAt: new Date() });

    // Mark product as sold with buyer info and sold date
    const productId = (trade.product && typeof trade.product === 'object') ? trade.product._id : trade.product;
    await Product.findByIdAndUpdate(productId, { 
      status: 'sold', 
      buyer: trade.buyer,
      soldAt: new Date()
    });

    // Reject all other pending trades for this product
    const otherTrades = await Trade.find({ product: productId, status: 'pending' });
    for (const other of otherTrades) {
      if (other._id !== req.params.id) {
        await Trade.findByIdAndUpdate(other._id, { status: 'rejected' });
      }
    }

    res.json({
      success: true,
      message: `Trade completed! ${tradeAmount} credits transferred.`,
      trade: { ...trade, status: 'completed' }
    });
  } catch (error) {
    console.error('Accept trade error:', error);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/trades/:id/reject
router.put('/:id/reject', protect, async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id);
    if (!trade) return res.status(404).json({ success: false, message: 'Trade not found.' });

    const tradeSeller = String(trade.seller).trim();
    const currentUser = String(req.user._id).trim();
    if (tradeSeller !== currentUser) {
      return res.status(403).json({ success: false, message: 'Only the seller can reject.' });
    }

    if (trade.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Trade is no longer pending.' });
    }

    const updated = await Trade.findByIdAndUpdate(req.params.id, { status: 'rejected' });
    res.json({ success: true, message: 'Trade rejected.', trade: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/trades/:id/cancel
router.put('/:id/cancel', protect, async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id);
    if (!trade) return res.status(404).json({ success: false, message: 'Trade not found.' });

    const tradeBuyer = String(trade.buyer).trim();
    const currentUser = String(req.user._id).trim();
    if (tradeBuyer !== currentUser) {
      return res.status(403).json({ success: false, message: 'Only the buyer can cancel.' });
    }

    if (trade.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Can only cancel pending trades.' });
    }

    const updated = await Trade.findByIdAndUpdate(req.params.id, { status: 'cancelled' });
    res.json({ success: true, message: 'Trade request cancelled.', trade: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
