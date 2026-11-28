const Database = require('better-sqlite3');

class InventoryDatabase {
  constructor(file) { this.db = new Database(file); }

  initialize() {
    this.db.pragma('foreign_keys = ON');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, product_code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, category_id INTEGER, price REAL NOT NULL DEFAULT 0, quantity INTEGER NOT NULL DEFAULT 0, description TEXT DEFAULT '', low_stock_threshold INTEGER NOT NULL DEFAULT 5, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL);
      CREATE TABLE IF NOT EXISTS sales (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL, quantity INTEGER NOT NULL, unit_price REAL NOT NULL, total REAL NOT NULL, sold_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(product_id) REFERENCES products(id));
      CREATE TABLE IF NOT EXISTS stock_history (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL, change_amount INTEGER NOT NULL, type TEXT NOT NULL, note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(product_id) REFERENCES products(id));
    `);
    if (!this.db.prepare('SELECT COUNT(*) AS count FROM categories').get().count) {
      this.db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)').run('Office supplies', 'Everyday workplace essentials');
      this.db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)').run('Electronics', 'Devices and accessories');
    }
  }

  listCategories() { return this.db.prepare('SELECT c.*, COUNT(p.id) AS product_count FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.name').all(); }
  createCategory({ name, description = '' }) { return this.db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)').run(name.trim(), description.trim()); }
  updateCategory(id, { name, description = '' }) { return this.db.prepare('UPDATE categories SET name = ?, description = ? WHERE id = ?').run(name.trim(), description.trim(), id); }
  deleteCategory(id) { return this.db.prepare('DELETE FROM categories WHERE id = ?').run(id); }

  listProducts({ search = '', categoryId = '' } = {}) {
    let query = `SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE 1=1`;
    const params = [];
    if (search) { query += ' AND (p.name LIKE ? OR p.product_code LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (categoryId) { query += ' AND p.category_id = ?'; params.push(categoryId); }
    return this.db.prepare(`${query} ORDER BY p.created_at DESC`).all(...params);
  }

  createProduct(product) {
    const quantity = Number(product.quantity || 0);
    const result = this.db.prepare('INSERT INTO products (product_code, name, category_id, price, quantity, description, low_stock_threshold) VALUES (?, ?, ?, ?, ?, ?, ?)').run(product.productCode.trim(), product.name.trim(), product.categoryId || null, Number(product.price), quantity, (product.description || '').trim(), Number(product.lowStockThreshold || 5));
    if (quantity) this.db.prepare("INSERT INTO stock_history (product_id, change_amount, type, note) VALUES (?, ?, 'initial', 'Initial stock')").run(result.lastInsertRowid, quantity);
    return result;
  }
  updateProduct(id, product) { return this.db.prepare("UPDATE products SET product_code = ?, name = ?, category_id = ?, price = ?, description = ?, low_stock_threshold = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(product.productCode.trim(), product.name.trim(), product.categoryId || null, Number(product.price), (product.description || '').trim(), Number(product.lowStockThreshold || 5), id); }
  deleteProduct(id) { return this.db.transaction(() => { this.db.prepare('DELETE FROM stock_history WHERE product_id = ?').run(id); this.db.prepare('DELETE FROM sales WHERE product_id = ?').run(id); return this.db.prepare('DELETE FROM products WHERE id = ?').run(id); })(); }

  adjustStock({ productId, amount, type, note = '' }) {
    const change = type === 'reduce' ? -Math.abs(Number(amount)) : Math.abs(Number(amount));
    return this.db.transaction(() => {
      const product = this.db.prepare('SELECT quantity FROM products WHERE id = ?').get(productId);
      if (!product) throw new Error('Product was not found');
      if (product.quantity + change < 0) throw new Error('Stock cannot be reduced below zero');
      this.db.prepare('UPDATE products SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(change, productId);
      return this.db.prepare('INSERT INTO stock_history (product_id, change_amount, type, note) VALUES (?, ?, ?, ?)').run(productId, change, type, note.trim());
    })();
  }

  createSale({ productId, quantity }) {
    return this.db.transaction(() => {
      const product = this.db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
      const units = Number(quantity);
      if (!product) throw new Error('Product was not found');
      if (!Number.isInteger(units) || units < 1) throw new Error('Sale quantity must be at least one');
      if (product.quantity < units) throw new Error('Not enough stock available');
      const total = product.price * units;
      this.db.prepare('UPDATE products SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(units, productId);
      this.db.prepare("INSERT INTO stock_history (product_id, change_amount, type, note) VALUES (?, ?, 'sale', 'Sold through sales register')").run(productId, -units);
      return this.db.prepare('INSERT INTO sales (product_id, quantity, unit_price, total) VALUES (?, ?, ?, ?)').run(productId, units, product.price, total);
    })();
  }

  stockHistory() { return this.db.prepare('SELECT h.*, p.name AS product_name, p.product_code FROM stock_history h JOIN products p ON p.id = h.product_id ORDER BY h.created_at DESC, h.id DESC LIMIT 100').all(); }
  listSales() { return this.db.prepare('SELECT s.*, p.name AS product_name, p.product_code FROM sales s JOIN products p ON p.id = s.product_id ORDER BY s.sold_at DESC, s.id DESC').all(); }
  summary() {
    const metrics = this.db.prepare(`SELECT COUNT(*) AS totalProducts, COALESCE(SUM(quantity), 0) AS totalQuantity, COALESCE(SUM(price * quantity), 0) AS inventoryValue, COALESCE(SUM(CASE WHEN quantity <= low_stock_threshold THEN 1 ELSE 0 END), 0) AS lowStock, COALESCE(SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END), 0) AS outOfStock FROM products`).get();
    return { ...metrics, recent: this.db.prepare('SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id = p.category_id ORDER BY p.created_at DESC LIMIT 5').all(), lowStockProducts: this.db.prepare('SELECT * FROM products WHERE quantity <= low_stock_threshold ORDER BY quantity ASC').all(), salesTotal: this.db.prepare('SELECT COALESCE(SUM(total), 0) AS total FROM sales').get().total };
  }
}

module.exports = { InventoryDatabase };
