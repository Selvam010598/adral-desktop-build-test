const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('stockmate', {
  summary: () => invoke('inventory:summary'),
  products: (filters) => invoke('inventory:products', filters),
  createProduct: (product) => invoke('inventory:product:create', product),
  updateProduct: (id, product) => invoke('inventory:product:update', id, product),
  deleteProduct: (id) => invoke('inventory:product:delete', id),
  categories: () => invoke('inventory:categories'),
  createCategory: (category) => invoke('inventory:category:create', category),
  updateCategory: (id, category) => invoke('inventory:category:update', id, category),
  deleteCategory: (id) => invoke('inventory:category:delete', id),
  updateStock: (payload) => invoke('inventory:stock:update', payload),
  history: () => invoke('inventory:history'),
  sales: () => invoke('inventory:sales'),
  createSale: (sale) => invoke('inventory:sale:create', sale)
});
