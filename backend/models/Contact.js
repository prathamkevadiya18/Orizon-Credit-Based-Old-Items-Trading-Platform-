const { pool } = require('../config/db');

const ContactModel = {
  async create(data) {
    const result = await pool.query(
      `INSERT INTO contacts (name, email, subject, message, is_read)
       VALUES ($1, $2, $3, $4, false) RETURNING *`,
      [data.name, data.email, data.subject, data.message]
    );
    return this._format(result.rows[0]);
  },

  async findById(id) {
    const result = await pool.query('SELECT * FROM contacts WHERE id = $1', [id]);
    if (result.rows.length === 0) return null;
    return this._format(result.rows[0]);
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
      `UPDATE contacts SET ${setClauses.join(', ')} WHERE id = $${paramIdx}`,
      values
    );
    return await this.findById(id);
  },

  async countDocuments(query = {}) {
    const { where, values } = this._buildWhere(query);
    const result = await pool.query(`SELECT COUNT(*)::int AS count FROM contacts${where}`, values);
    return result.rows[0].count;
  },

  async find(query = {}, options = {}) {
    const { where, values } = this._buildWhere(query);

    let orderBy = 'ORDER BY created_at DESC';
    if (options.sort) {
      const sortField = options.sort.startsWith('-') ? options.sort.substring(1) : options.sort;
      const sortDir = options.sort.startsWith('-') ? 'DESC' : 'ASC';
      orderBy = `ORDER BY ${this._toSnake(sortField)} ${sortDir}`;
    }

    const result = await pool.query(
      `SELECT * FROM contacts${where} ${orderBy}`,
      values
    );
    return result.rows.map(row => this._format(row));
  },

  // --- Helpers ---
  _format(row) {
    if (!row) return null;
    return {
      _id: row.id,
      id: row.id,
      name: row.name,
      email: row.email,
      subject: row.subject,
      message: row.message,
      isRead: row.is_read,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  },

  _toSnake(camel) {
    const map = {
      isRead: 'is_read', createdAt: 'created_at', updatedAt: 'updated_at'
    };
    return map[camel] || camel;
  },

  _buildWhere(query) {
    const clauses = [];
    const values = [];
    let paramIdx = 1;

    for (const [key, value] of Object.entries(query)) {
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

module.exports = ContactModel;
