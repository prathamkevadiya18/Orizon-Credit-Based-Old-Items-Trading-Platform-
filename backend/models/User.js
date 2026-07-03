const { pool } = require('../config/db');
const bcrypt = require('bcryptjs');

const UserModel = {
  // Create a new user
  async create(data) {
    const salt = await bcrypt.genSalt(12);
    data.password = await bcrypt.hash(data.password, salt);

    const defaults = {
      phone: '', city: '', state: '', pincode: '', address: '',
      bio: '', avatar: '', credits: 100, role: 'user', isActive: true,
      totalTrades: 0, rating: 0, ratingCount: 0
    };
    const merged = { ...defaults, ...data };

    const result = await pool.query(
      `INSERT INTO users (name, email, password, phone, city, state, pincode, address, bio, avatar, credits, role, is_active, total_trades, rating, rating_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [merged.name, merged.email, merged.password, merged.phone, merged.city, merged.state,
       merged.pincode, merged.address, merged.bio, merged.avatar, merged.credits, merged.role,
       merged.isActive, merged.totalTrades, merged.rating, merged.ratingCount]
    );
    return this._format(result.rows[0]);
  },

  // Find user by ID
  async findById(id) {
    if (!id) return null;
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
  },

  // Find user by ID without password
  async findByIdSafe(id) {
    if (!id) return null;
    const result = await pool.query(
      'SELECT id, name, email, phone, city, state, pincode, address, bio, avatar, credits, role, is_active, total_trades, rating, rating_count, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
  },

  // Find one by query (e.g. email)
  async findOne(query) {
    const field = Object.keys(query)[0];
    const value = query[field];
    const dbField = this._toSnake(field);
    const result = await pool.query(`SELECT * FROM users WHERE ${dbField} = $1 LIMIT 1`, [value]);
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
  },

  // Update user by ID
  async findByIdAndUpdate(id, updateData, options = {}) {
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
    setClauses.push(`updated_at = NOW()`);
    values.push(id);

    await pool.query(
      `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${paramIdx}`,
      values
    );

    if (options.new !== false) {
      return await this.findByIdSafe(id);
    }
    return null;
  },

  // Compare password
  async comparePassword(enteredPassword, hashedPassword) {
    return await bcrypt.compare(enteredPassword, hashedPassword);
  },

  // Count documents matching query
  async countDocuments(query = {}) {
    const { where, values } = this._buildWhere(query);
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM users${where}`, values);
    return result.rows[0].count;
  },

  // Find with filters, pagination, sorting
  async find(query = {}, options = {}) {
    const { where, values } = this._buildWhere(query);
    let paramIdx = values.length + 1;

    // Build ORDER BY
    let orderBy = 'ORDER BY created_at DESC';
    if (options.sort) {
      const sortField = options.sort.startsWith('-') ? options.sort.substring(1) : options.sort;
      const sortDir = options.sort.startsWith('-') ? 'DESC' : 'ASC';
      orderBy = `ORDER BY ${this._toSnake(sortField)} ${sortDir}`;
    }

    // Build LIMIT/OFFSET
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

    // Select columns
    const selectCols = options.select === '-password'
      ? 'id, name, email, phone, city, state, pincode, address, bio, avatar, credits, role, is_active, total_trades, rating, rating_count, created_at, updated_at'
      : '*';

    const result = await pool.query(
      `SELECT ${selectCols} FROM users${where} ${orderBy}${limitOffset}`,
      values
    );

    return result.rows.map(row => this._format(row));
  },

  // Save (update) a user object
  async save(user) {
    const { _id, id, ...data } = user;
    const docId = _id || id;
    delete data.password; // Don't update password on save
    return await this.findByIdAndUpdate(docId, data, { new: true });
  },

  // --- Helper Methods ---

  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      name: row.name,
      email: row.email,
      password: row.password,
      phone: row.phone || '',
      city: row.city || '',
      state: row.state || '',
      pincode: row.pincode || '',
      address: row.address || '',
      bio: row.bio || '',
      avatar: row.avatar || '',
      credits: row.credits,
      role: row.role,
      isActive: row.is_active,
      totalTrades: row.total_trades,
      rating: parseFloat(row.rating) || 0,
      ratingCount: row.rating_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  },

  _toSnake(camel) {
    const map = {
      isActive: 'is_active', totalTrades: 'total_trades', ratingCount: 'rating_count',
      createdAt: 'created_at', updatedAt: 'updated_at', creditPrice: 'credit_price',
      isFeatured: 'is_featured', isRead: 'is_read', productName: 'product_name',
      creditAmount: 'credit_amount', completedAt: 'completed_at', soldAt: 'sold_at'
    };
    return map[camel] || camel;
  },

  _buildWhere(query) {
    const clauses = [];
    const values = [];
    let paramIdx = 1;

    // Handle $or queries (search)
    if (query.$or) {
      const orClauses = [];
      for (const condition of query.$or) {
        const field = Object.keys(condition)[0];
        const dbField = this._toSnake(field);
        const val = condition[field];
        if (val && val.$regex) {
          orClauses.push(`${dbField} ILIKE $${paramIdx}`);
          values.push(`%${val.$regex}%`);
          paramIdx++;
        } else {
          orClauses.push(`${dbField} = $${paramIdx}`);
          values.push(val);
          paramIdx++;
        }
      }
      if (orClauses.length > 0) {
        clauses.push(`(${orClauses.join(' OR ')})`);
      }
    }

    // Handle simple equality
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

module.exports = UserModel;
