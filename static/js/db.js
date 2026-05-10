// Initialize Dexie
const db = new Dexie("BuyOrPassDB");

// Define local stores
// '++id' is auto-increment, 'sync_id' is our UUID for reviews
db.version(1).stores({
  products: '++id, name, category',
  reviews: 'sync_id, product_id, updated_at, synced'
});