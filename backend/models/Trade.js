const { pool } = require('../config/db');

const TradeModel = {
  async create(data) {
    const defaults = { status: 'pending', message: '' };
    const merged = { ...defaults, ...data };

    const result = await pool.query(
      `INSERT INTO trades (product, product_name, buyer, seller, credit_amount, message, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [merged.product, merged.productName, merged.buyer, merged.seller,
       merged.creditAmount, merged.message, merged.status]
    );
    return this._format(result.rows[0]);
  },

  async findById(id) {
    if (!id) return null;
    const result = await pool.query('SELECT * FROM trades WHERE id = $1', [id]);
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
  },

  async findOne(query) {
    const { where, values } = this._buildWhere(query);
    const result = await pool.query(`SELECT * FROM trades${where} LIMIT 1`, values);
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
  },

  async findFirst(query = {}) {
    return await this.findOne(query);
  },

  async findByIdAndUpdate(id, updateData) {
    const setClauses = [];
    const values = [];
    let paramIdx = 1;

    for (const [key, value] of Object.entries(updateData)) {
      if (key === 'updatedAt') continue;
      const dbField = this._toSnake(key);
      setClauses.push(`${dbField} = $${paramIdx}`);
      values.push(value);
      paramIdx++;
    }
    setClauses.push('updated_at = NOW()');
    values.push(id);

    await pool.query(
      `UPDATE trades SET ${setClauses.join(', ')} WHERE id = $${paramIdx}`,
      values
    );
    return await this.findById(id);
  },

  async countDocuments(query = {}) {
    const { where, values } = this._buildWhere(query);
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM trades${where}`, values);
    return result.rows[0].count;
  },

  async find(query = {}, options = {}) {
    const { where, values } = this._buildWhere(query);
    let paramIdx = values.length + 1;

    // ORDER BY
    let orderBy = 'ORDER BY t.created_at DESC';
    if (options.sort) {
      const sortField = options.sort.startsWith('-') ? options.sort.substring(1) : options.sort;
      const sortDir = options.sort.startsWith('-') ? 'DESC' : 'ASC';
      orderBy = `ORDER BY t.${this._toSnake(sortField)} ${sortDir}`;
    }

    // LIMIT/OFFSET
    let limitOffset = '';
    if (options.limit) {
      limitOffset += ` LIMIT $${paramIdx}`;
      values.push(options.limit);
      paramIdx++;
    }
    if (options.skip) {
      limitOffset += ` OFFSET $${paramIdx}`;
      values.push(options.skip);
      paramIdx++;
    }

    // Populate with JOINs
    if (options.populate && options.populate.length > 0) {
      const populateList = Array.isArray(options.populate) ? options.populate : [options.populate];
      let joins = '';
      let extraCols = '';

      if (populateList.includes('buyer')) {
        joins += ' LEFT JOIN users ub ON t.buyer = ub.id';
        extraCols += `, ub.id AS buyer_id, ub.name AS buyer_name, ub.city AS buyer_city, ub.rating AS buyer_rating, ub.total_trades AS buyer_total_trades, ub.avatar AS buyer_avatar, ub.state AS buyer_state, ub.pincode AS buyer_pincode, ub.address AS buyer_address, ub.phone AS buyer_phone`;
      }
      if (populateList.includes('seller')) {
        joins += ' LEFT JOIN users us ON t.seller = us.id';
        extraCols += `, us.id AS seller_id, us.name AS seller_name, us.city AS seller_city, us.rating AS seller_rating, us.total_trades AS seller_total_trades, us.avatar AS seller_avatar, us.phone AS seller_phone, us.address AS seller_address, us.state AS seller_state, us.pincode AS seller_pincode`;
      }
      if (populateList.includes('product')) {
        joins += ' LEFT JOIN products pr ON t.product = pr.id';
        extraCols += `, pr.id AS product_id, pr.title AS product_title, pr.description AS product_description, pr.category AS product_category, pr.condition AS product_condition, pr.credit_price AS product_credit_price, pr.images AS product_images, pr.status AS product_status`;
      }

      // Adjust WHERE clause for alias
      const adjustedWhere = where
        .replace(/\b(id|product|buyer|seller|status|credit_amount|product_name|message)\b(?!\w)/g, 't.$1');

      const result = await pool.query(
        `SELECT t.*${extraCols} FROM trades t${joins}${adjustedWhere} ${orderBy}${limitOffset}`,
        values
      );

      return result.rows.map(row => {
        const trade = this._format(row);

        if (populateList.includes('buyer') && row.buyer_id) {
          trade.buyer = {
            _id: row.buyer_id, id: row.buyer_id,
            name: row.buyer_name || '', city: row.buyer_city || '',
            rating: parseFloat(row.buyer_rating) || 0,
            totalTrades: row.buyer_total_trades || 0,
            avatar: row.buyer_avatar || '',
            state: row.buyer_state || '', pincode: row.buyer_pincode || '',
            address: row.buyer_address || '', phone: row.buyer_phone || ''
          };
        } else if (populateList.includes('buyer') && trade.buyer) {
          trade.buyer = { _id: trade.buyer, name: 'Unknown' };
        }

        if (populateList.includes('seller') && row.seller_id) {
          trade.seller = {
            _id: row.seller_id, id: row.seller_id,
            name: row.seller_name || '', city: row.seller_city || '',
            rating: parseFloat(row.seller_rating) || 0,
            totalTrades: row.seller_total_trades || 0,
            avatar: row.seller_avatar || '',
            phone: row.seller_phone || '',
            address: row.seller_address || '',
            state: row.seller_state || '',
            pincode: row.seller_pincode || ''
          };
        } else if (populateList.includes('seller') && trade.seller) {
          trade.seller = { _id: trade.seller, name: 'Unknown' };
        }

        if (populateList.includes('product') && row.product_id) {
          trade.product = {
            _id: row.product_id, id: row.product_id,
            title: row.product_title || '', description: row.product_description || '',
            category: row.product_category || '', condition: row.product_condition || '',
            creditPrice: row.product_credit_price, images: row.product_images || [],
            status: row.product_status || ''
          };
        } else if (populateList.includes('product') && trade.product) {
          trade.product = { _id: trade.product, title: 'Unknown' };
        }

        return trade;
      });
    }

    // Without populate
    const result = await pool.query(
      `SELECT * FROM trades AS t${where} ${orderBy}${limitOffset}`,
      values
    );
    return result.rows.map(row => this._format(row));
  },

  async save(trade) {
    const { _id, id, ...data } = trade;
    const docId = _id || id;
    return await this.findByIdAndUpdate(docId, data);
  },

  async updateMany(query, update) {
    const { where, values } = this._buildWhere(query);
    let paramIdx = values.length + 1;

    const setClauses = [];
    for (const [key, value] of Object.entries(update)) {
      if (key === 'updatedAt') continue;
      const dbField = this._toSnake(key);
      setClauses.push(`${dbField} = $${paramIdx}`);
      values.push(value);
      paramIdx++;
    }
    setClauses.push('updated_at = NOW()');

    const result = await pool.query(
      `UPDATE trades SET ${setClauses.join(', ')}${where}`,
      values
    );
    return { modifiedCount: result.rowCount };
  },

  // --- Helpers ---
  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      product: row.product,
      productName: row.product_name,
      buyer: row.buyer,
      seller: row.seller,
      creditAmount: row.credit_amount,
      message: row.message || '',
      status: row.status,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  },

  _toSnake(camel) {
    const map = {
      creditPrice: 'credit_price', isFeatured: 'is_featured',
      isActive: 'is_active', totalTrades: 'total_trades',
      createdAt: 'created_at', updatedAt: 'updated_at',
      soldAt: 'sold_at', ratingCount: 'rating_count',
      isRead: 'is_read', productName: 'product_name',
      creditAmount: 'credit_amount', completedAt: 'completed_at'
    };
    return map[camel] || camel;
  },

  _buildWhere(query) {
    const clauses = [];
    const values = [];
    let paramIdx = 1;

    // Handle $or
    if (query.$or) {
      const orClauses = [];
      for (const condition of query.$or) {
        for (const [key, value] of Object.entries(condition)) {
          const dbField = this._toSnake(key);
          orClauses.push(`${dbField} = $${paramIdx}`);
          values.push(value);
          paramIdx++;
        }
      }
      if (orClauses.length > 0) {
        clauses.push(`(${orClauses.join(' OR ')})`);
      }
    }

    // Handle _id.$ne
    if (query._id && query._id.$ne) {
      clauses.push(`id != $${paramIdx}`);
      values.push(query._id.$ne);
      paramIdx++;
    }

    // Simple equality
    for (const [key, value] of Object.entries(query)) {
      if (key === '$or' || key === '_id') continue;
      if (value === undefined) continue;
      if (typeof value === 'object' && value !== null) continue;
      const dbField = this._toSnake(key);
      clauses.push(`${dbField} = $${paramIdx}`);
      values.push(value);
      paramIdx++;
    }

    const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
    return { where, values };
  }
};

module.exports = TradeModel;
