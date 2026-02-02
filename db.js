
const mysql = require('mysql2');
const redis = require('redis');
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'root',
  database: 'work'
});

// Redis客户端
const redisClient = redis.createClient();
redisClient.connect().catch(console.error);

function getAllUsers(callback) {
  connection.query('SELECT * FROM user', (err, results) => {
    callback(err, results);
  });
}

async function getAllProducts(callback) {
  try {
    // 先查Redis缓存
    const cacheKey = 'products:all';
    const cache = await redisClient.get(cacheKey);
    if (cache) {
      // 命中缓存
      return callback(null, JSON.parse(cache));
    }
    // 未命中缓存，查数据库
    connection.query('SELECT * FROM products', async (err, results) => {
      if (!err) {
        // 写入缓存，设置60秒过期
        await redisClient.set(cacheKey, JSON.stringify(results), { EX: 600 });
      }
      callback(err, results);
    });
  } catch (e) {
    // Redis异常时降级为查库
    connection.query('SELECT * FROM products', (err, results) => {
      callback(err, results);
    });
  }
}

function addOrder(userId, items, total, callback) {
  const orderNumber = 'ORD' + Date.now(); // 简单订单号生成
  connection.query('INSERT INTO orders (user_id, order_number, total, created_at) VALUES (?, ?, ?, NOW())', [userId, orderNumber, total], (err, result) => {
    if (err) return callback(err);
    const orderId = result.insertId;
    // 插入订单详情
    const values = items.map(item => [orderId, item.productId, item.quantity]);
    if (values.length === 0) return callback(null, { insertId: orderId });
    connection.query('INSERT INTO order_items (order_id, product_id, quantity) VALUES ?', [values], (err2) => {
      if (err2) return callback(err2);
      callback(null, { insertId: orderId });
    });
  });
}

module.exports = {
  getAllUsers,
  getAllProducts,
  addOrder,
  query: connection.query.bind(connection)
};