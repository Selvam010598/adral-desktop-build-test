const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { InventoryDatabase } = require('../electron/database.cjs');

function fixture() {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'stockmate-')), 'inventory.db');
  const database = new InventoryDatabase(file);
  database.initialize();
  return database;
}

test('creates, edits and deletes products', () => {
  const db = fixture();
  const category = db.createCategory({ name: 'Test category' });
  const product = db.createProduct({ productCode: 'TEST-1', name: 'Desk Lamp', categoryId: category.lastInsertRowid, price: 24.5, quantity: 12, description: 'LED lamp', lowStockThreshold: 3 });
  assert.equal(db.listProducts()[0].name, 'Desk Lamp');
  db.updateProduct(product.lastInsertRowid, { productCode: 'TEST-1', name: 'Reading Lamp', categoryId: category.lastInsertRowid, price: 28, description: 'Warm light', lowStockThreshold: 4 });
  assert.equal(db.listProducts()[0].name, 'Reading Lamp');
  db.deleteProduct(product.lastInsertRowid);
  assert.equal(db.listProducts().length, 0);
});

test('tracks stock movements and low stock alerts', () => {
  const db = fixture();
  const product = db.createProduct({ productCode: 'TEST-2', name: 'Notebook', price: 4, quantity: 3, lowStockThreshold: 3 });
  db.adjustStock({ productId: product.lastInsertRowid, amount: 2, type: 'add', note: 'Delivery' });
  db.adjustStock({ productId: product.lastInsertRowid, amount: 3, type: 'reduce', note: 'Count correction' });
  assert.equal(db.listProducts()[0].quantity, 2);
  assert.equal(db.summary().lowStock, 1);
  assert.equal(db.stockHistory().length, 3);
});

test('calculates sales and persists local data', () => {
  const db = fixture();
  const product = db.createProduct({ productCode: 'TEST-3', name: 'Cable', price: 10, quantity: 8, lowStockThreshold: 2 });
  db.createSale({ productId: product.lastInsertRowid, quantity: 3 });
  assert.equal(db.listProducts()[0].quantity, 5);
  assert.equal(db.listSales()[0].total, 30);
  assert.equal(db.summary().salesTotal, 30);
});
