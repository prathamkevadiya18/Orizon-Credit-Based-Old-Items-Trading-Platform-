const { pool } = require('../config/db');

const ProductModel = {
  async create(data) {
    const defaults = {
      images: [], location: '', status: 'available',
      views: 0, isFeatured: false
    };
    const merged = { ...defaults, ...data };

    const result = await pool.query(
      `INSERT INTO products (title, description, category, condition, credit_price, images, location, status, views, is_featured, seller)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [merged.title, merged.description, merged.category, merged.condition,
       merged.creditPrice, merged.images, merged.location, merged.status,
       merged.views, merged.isFeatured, merged.seller]
    );
    return this._format(result.rows[0]);
  },

  async findById(id) {
    if (!id) return null;
    const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
  },

  async findByIdAndUpdate(id, updateData, options = {}) {
    // Handle $inc (e.g. views increment)
    if (updateData.$inc) {
      for (const [key, val] of Object.entries(updateData.$inc)) {
        const dbField = this._toSnake(key);
        await pool.query(`UPDATE products SET ${dbField} = ${dbField} + $1, updated_at = NOW() WHERE id = $2`, [val, id]);
      }
      delete updateData.$inc;
    }

    const setClauses = [];
    const values = [];
    let paramIdx = 1;

    for (const [key, value] of Object.entries(updateData)) {
      if (key === 'updatedAt' || key === '$inc') continue;
      const dbField = this._toSnake(key);
      setClauses.push(`${dbField} = $${paramIdx}`);
      values.push(value);
      paramIdx++;
    }

    if (setClauses.length > 0) {
      setClauses.push('updated_at = NOW()');
      values.push(id);
      await pool.query(
        `UPDATE products SET ${setClauses.join(', ')} WHERE id = $${paramIdx}`,
        values
      );
    }

    if (options.new !== false) return await this.findById(id);
    return null;
  },

  async findByIdAndDelete(id) {
    await pool.query('DELETE FROM products WHERE id = $1', [id]);
  },

  async countDocuments(query = {}) {
    const { where, values } = this._buildWhere(query);
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM products${where}`, values);
    return result.rows[0].count;
  },

  async find(query = {}, options = {}) {
    const { where, values } = this._buildWhere(query);
    let paramIdx = values.length + 1;

    // ORDER BY
    let orderBy = 'ORDER BY p.created_at DESC';
    if (options.sort) {
      const sortField = options.sort.startsWith('-') ? options.sort.substring(1) : options.sort;
      const sortDir = options.sort.startsWith('-') ? 'DESC' : 'ASC';
      orderBy = `ORDER BY p.${this._toSnake(sortField)} ${sortDir}`;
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

    // If populate, use JOIN
    if (options.populate) {
      const populateFields = options.populateFields
        ? options.populateFields.split(' ').map(f => `u.${this._toSnake(f)} AS seller_${f}`).join(', ')
        : 'u.id AS seller_id, u.name AS seller_name, u.city AS seller_city, u.rating AS seller_rating, u.total_trades AS seller_total_trades, u.avatar AS seller_avatar, u.email AS seller_email, u.created_at AS seller_created_at';

      // Replace 'p.' prefix in where for non-joined query
      const adjustedWhere = where.replace(/\b(id|title|description|category|condition|credit_price|status|seller|is_featured|views|location)\b/g, 'p.$1');

      const result = await pool.query(
        `SELECT p.*, ${populateFields}
         FROM products p
         LEFT JOIN users u ON p.seller = u.id
         ${adjustedWhere} ${orderBy}${limitOffset}`,
        values
      );

      return result.rows.map(row => {
        const product = this._format(row);
        // Build seller object from joined fields
        if (row.seller_id || row.seller_name) {
          const seller = { _id: row.seller_id || row.seller, id: row.seller_id || row.seller };
          if (options.populateFields) {
            options.populateFields.split(' ').forEach(f => {
              const dbKey = `seller_${f}`;
              if (row[dbKey] !== undefined) {
                // Map snake to camel for certain fields
                if (f === 'totalTrades') seller.totalTrades = row['seller_total_trades'] || row[dbKey];
                else seller[f] = row[dbKey];
              }
            });
          } else {
            seller.name = row.seller_name || '';
            seller.city = row.seller_city || '';
            seller.rating = parseFloat(row.seller_rating) || 0;
            seller.totalTrades = row.seller_total_trades || 0;
            seller.avatar = row.seller_avatar || '';
            seller.email = row.seller_email || '';
            seller.createdAt = row.seller_created_at;
          }
          product.seller = seller;
        }
        return product;
      });
    }

    // Without populate — simple query
    // Need to use 'products' not 'p' alias when no JOIN
    const result = await pool.query(
      `SELECT * FROM products AS p${where} ${orderBy}${limitOffset}`,
      values
    );
    return result.rows.map(row => this._format(row));
  },

  // Aggregate for category stats
  async aggregate(pipeline) {
    if (pipeline.length >= 2 && pipeline[1].$group) {
      const matchStage = pipeline[0].$match || {};
      let where = '';
      const values = [];
      let paramIdx = 1;

      for (const [key, value] of Object.entries(matchStage)) {
        const dbField = this._toSnake(key);
        if (values.length === 0) where = ' WHERE ';
        else where += ' AND ';
        where += `${dbField} = $${paramIdx}`;
        values.push(value);
        paramIdx++;
      }

      const groupField = pipeline[1].$group._id.replace('$', '');
      const dbGroupField = this._toSnake(groupField);

      const result = await pool.query(
        `SELECT ${dbGroupField} AS _id, COUNT(*)::int AS count FROM products${where} GROUP BY ${dbGroupField} ORDER BY count DESC`,
        values
      );
      return result.rows;
    }
    return [];
  },

  // Update many documents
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
      `UPDATE products SET ${setClauses.join(', ')}${where}`,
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
      title: row.title,
      description: row.description,
      category: row.category,
      condition: row.condition,
      creditPrice: row.credit_price,
      images: row.images || [],
      location: row.location || '',
      status: row.status,
      views: row.views || 0,
      isFeatured: row.is_featured,
      seller: row.seller,
      buyer: row.buyer,
      soldAt: row.sold_at,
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

    // Handle $or (search)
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
        } else if (val && val.$nin) {
          // Skip $nin in $or, handle separately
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

    // Handle _id.$nin
    if (query._id && query._id.$nin) {
      const excludeIds = query._id.$nin.map(id =>
        typeof id === 'object' && id._id ? id._id.toString() : id.toString()
      );
      if (excludeIds.length > 0) {
        clauses.push(`id NOT IN (${excludeIds.map(() => `$${paramIdx++}`).join(',')})`);
        values.push(...excludeIds);
      }
    }

    // Simple equality + range filters
    for (const [key, value] of Object.entries(query)) {
      if (key === '$or' || key === '_id') continue;
      if (value === undefined) continue;

      const dbField = this._toSnake(key);

      if (typeof value === 'object' && value !== null) {
        if (value.$gte !== undefined) {
          clauses.push(`${dbField} >= $${paramIdx}`);
          values.push(value.$gte);
          paramIdx++;
        }
        if (value.$lte !== undefined) {
          clauses.push(`${dbField} <= $${paramIdx}`);
          values.push(value.$lte);
          paramIdx++;
        }
      } else {
        clauses.push(`${dbField} = $${paramIdx}`);
        values.push(value);
        paramIdx++;
      }
    }

    const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
    return { where, values };
  }
};

module.exports = ProductModel;
