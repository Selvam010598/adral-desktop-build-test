const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const { InventoryDatabase } = require('./database.cjs');

let database;

function createWindow() {
  const window = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: '#f5f7fb',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';
  if (process.env.NODE_ENV === 'development' || !app.isPackaged) window.loadURL(devUrl);
  else window.loadFile(path.join(__dirname, '../dist/renderer/index.html'));
}

app.whenReady().then(() => {
  database = new InventoryDatabase(path.join(app.getPath('userData'), 'stockmate.db'));
  database.initialize();

  ipcMain.handle('inventory:summary', () => database.summary());
  ipcMain.handle('inventory:products', (_event, filters) => database.listProducts(filters));
  ipcMain.handle('inventory:product:create', (_event, product) => database.createProduct(product));
  ipcMain.handle('inventory:product:update', (_event, id, product) => database.updateProduct(id, product));
  ipcMain.handle('inventory:product:delete', (_event, id) => database.deleteProduct(id));
  ipcMain.handle('inventory:categories', () => database.listCategories());
  ipcMain.handle('inventory:category:create', (_event, category) => database.createCategory(category));
  ipcMain.handle('inventory:category:update', (_event, id, category) => database.updateCategory(id, category));
  ipcMain.handle('inventory:category:delete', (_event, id) => database.deleteCategory(id));
  ipcMain.handle('inventory:stock:update', (_event, payload) => database.adjustStock(payload));
  ipcMain.handle('inventory:history', () => database.stockHistory());
  ipcMain.handle('inventory:sales', () => database.listSales());
  ipcMain.handle('inventory:sale:create', (_event, sale) => database.createSale(sale));
  createWindow();

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
