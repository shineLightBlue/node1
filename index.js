





const express = require('express');
const axios = require('axios');
const CryptoJS = require('crypto-js');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');

const app = express();
const LocalStrategy = require('passport-local').Strategy;

app.use(express.json());

const APPID = 'wx02fd22032ad61131';
const APPSECRET = 'eadb2550287e18b892d09c9341c96950';
const db = require('./db');
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(session({ secret: 'your-secret', resave: false, saveUninitialized: false }));
app.use(passport.initialize());
app.use(passport.session());
// Redis购物车实现
const redis = require('redis');
const redisClient = require('./db').redisClient || redis.createClient();
redisClient.connect().catch(()=>{});
passport.serializeUser((user, done) => {
  done(null, user.id); // 只保存用户id到session
});

passport.deserializeUser((id, done) => {
  db.query('SELECT * FROM user WHERE id = ?', [id], (err, results) => {
    if (err) return done(err);
    if (!results.length) return done(null, false);
    done(null, results[0]);
  });
});
passport.use(new LocalStrategy(
  function(username, password, done) {
    db.query('SELECT * FROM user WHERE username = ?', [username], (err, results) => {
      if (err) return done(err);
      if (!results.length) return done(null, false, { message: '用户不存在' });
      const user = results[0];
      if (user.password !== password) { // 实际项目应加密比对
        return done(null, false, { message: '密码错误' });
      }
      
      return done(null, user);
    });
  }
));
// 登录接口，触发 passport-local 校验
app.post('/login', passport.authenticate('local'), (req, res) => {
  res.json({ success: true, user: req.user });
});
// 注册接口（注册成功后自动登录）
app.post('/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.json({ success: false, message: '用户名和密码不能为空' });
  }
  // 检查用户名是否已存在
  db.query('SELECT * FROM user WHERE username = ?', [username], (err, results) => {
    if (err) return res.json({ success: false, message: '数据库错误' });
    if (results.length > 0) {
      return res.json({ success: false, message: '用户名已存在' });
    }
    // 插入新用户，enabled 字段设为 1
    db.query('INSERT INTO user (username, password, enabled) VALUES (?, ?, ?)', [username, password, 1], (err2, result) => {
      if (err2) return res.json({ success: false, message: '注册失败' });
      // 查询新用户信息
      db.query('SELECT * FROM user WHERE id = ?', [result.insertId], (err3, users) => {
        if (err3 || !users.length) return res.json({ success: false, message: '注册后查询失败' });
        // 自动登录
        req.login(users[0], (err4) => {
          if (err4) return res.json({ success: false, message: '自动登录失败' });
          res.json({ success: true, message: '注册并已登录', user: users[0] });
        });
      });
    });
  });
});
// 添加商品到购物车接口（Redis实现）
app.post('/cart', async (req, res) => {
  const { user_id, product_id, quantity } = req.body;
  if (!user_id || !product_id || !quantity) {
    return res.json({ success: false, error: '参数不完整' });
  }
  const cartKey = `cart:${user_id}`;
  try {
    // 先查原有数量
    const oldQty = await redisClient.hGet(cartKey, String(product_id));
    const newQty = (parseInt(oldQty) || 0) + quantity;
    await redisClient.hSet(cartKey, String(product_id), newQty);
    res.json({ success: true });
  } catch (e) {
    res.json({ success: false, error: e.message });
  }
});

// 获取用户购物车商品接口（Redis实现）
app.get('/cart', async (req, res) => {
  const userId = req.query.user_id;
  if (!userId) return res.json({ success: false, error: '缺少 user_id' });
  const cartKey = `cart:${userId}`;
  try {
    const cartObj = await redisClient.hGetAll(cartKey);
    const productIds = Object.keys(cartObj);
    if (productIds.length === 0) return res.json([]);
    // 查询商品详情
    const placeholders = productIds.map(() => '?').join(',');
    const sql = `SELECT id as product_id, name, price, image_url FROM products WHERE id IN (${placeholders})`;
    db.query(sql, productIds, (err, products) => {
      if (err) return res.json({ success: false, error: err.message });
      // 合并数量
      const result = products.map(p => ({
        ...p,
        quantity: parseInt(cartObj[p.product_id]) || 0
      }));
      res.json(result);
    });
  } catch (e) {
    res.json({ success: false, error: e.message });
  }
});
// 设置默认地址接口
app.patch('/user/address/:id/default', (req, res) => {
  const addressId = req.params.id;
  // 查询当前地址，获取 user_id
  const getSql = 'SELECT user_id FROM user_address WHERE id = ?';
  db.query(getSql, [addressId], (err, results) => {
    if (err) return res.json({ success: false, error: err.message });
    if (!results.length) return res.json({ success: false, error: '地址不存在' });
    const userId = results[0].user_id;
    // 先将该用户所有地址 is_default 设为 false，再将当前地址设为 true
    const resetSql = 'UPDATE user_address SET is_default = FALSE WHERE user_id = ?';
    db.query(resetSql, [userId], (err2) => {
      if (err2) return res.json({ success: false, error: err2.message });
      const setSql = 'UPDATE user_address SET is_default = TRUE WHERE id = ?';
      db.query(setSql, [addressId], (err3, result) => {
        if (err3) return res.json({ success: false, error: err3.message });
        if (result.affectedRows === 0) return res.json({ success: false, error: '地址不存在' });
        res.json({ success: true });
      });
    });
  });
});
// 查询所有用户接口
app.get('/users', (req, res) => {
  db.getAllUsers((err, results) => {
    if (err) {
      return res.status(500).json({ error: '查询失败', details: err });
    }
    res.json(results);
  });
});
// 获取指定用户所有地址接口
app.get('/user/:id/addresses', (req, res) => {
  const userId = req.params.id;
  const sql = 'SELECT * FROM user_address WHERE user_id = ? ORDER BY is_default DESC, id ASC';
  db.query(sql, [userId], (err, results) => {
    if (err) return res.json({ success: false, error: err.message });
    res.json(results);
  });
});
// 查询所有商品接口
app.get('/products', (req, res) => {
  db.getAllProducts((err, results) => {
    if (err) {
      return res.status(500).json({ error: '查询失败', details: err });
    }
    res.json(results);
  });
});

// 获取 Access Token（每天需要刷新）
let accessToken = null
let tokenExpireTime = 0
// 修复的解密函数
function decryptWechatData(encryptedData, iv, sessionKey) {
  try {
    // 使用正确的 CryptoJS 解密方式
    const sessionKeyBase64 = CryptoJS.enc.Base64.parse(sessionKey);
    const ivBase64 = CryptoJS.enc.Base64.parse(iv);
    const encryptedDataBase64 = CryptoJS.enc.Base64.parse(encryptedData);
    
    // 创建解密对象
    const decipher = CryptoJS.AES.decrypt(
      { ciphertext: encryptedDataBase64 },
      sessionKeyBase64,
      {
        iv: ivBase64,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      }
    );
    
    // 将解密结果转换为 UTF-8 字符串
    const decrypted = decipher.toString(CryptoJS.enc.Utf8);
    console.log('解密后的原始字符串:', decrypted);
    
    return JSON.parse(decrypted);
  } catch (error) {
    console.error('解密过程中出错:', error);
    throw error;
  }
}

// 更简单的解密函数 - 备用方案
function decryptWechatDataSimple(encryptedData, iv, sessionKey) {
  const sessionKeyBuffer = Buffer.from(sessionKey, 'base64');
  const encryptedDataBuffer = Buffer.from(encryptedData, 'base64');
  const ivBuffer = Buffer.from(iv, 'base64');
  
  // 使用 node 内置 crypto 模块
  const crypto = require('crypto');
  const decipher = crypto.createDecipheriv('aes-128-cbc', sessionKeyBuffer, ivBuffer);
  decipher.setAutoPadding(true);
  
  let decrypted = decipher.update(encryptedDataBuffer, 'binary', 'utf8');
  decrypted += decipher.final('utf8');
  console.log('解密后的原始字符串:', decrypted);
  
  return JSON.parse(decrypted);
}

// 1. 获取 Access Token
async function getAccessToken() {
  const now = Date.now();
  
  // 检查 token 是否有效（提前5分钟刷新）
  if (accessToken && now < tokenExpireTime - 5 * 60 * 1000) {
    return accessToken;
  }
  
  console.log('重新获取 Access Token...');
  
  try {
    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${APPID}&secret=${APPSECRET}`;
    
    const response = await axios.get(url);
    const data = response.data;
    
    if (data.errcode) {
      throw new Error(`获取 Token 失败: ${data.errmsg}`);
    }
    
    accessToken = data.access_token;
    tokenExpireTime = now + data.expires_in * 1000;
    
    console.log('Token 获取成功，有效期:', data.expires_in, '秒');
    return accessToken;
    
  } catch (error) {
    console.error('获取 Access Token 错误:', error.message);
    throw error;
  }
}

// 2. 发送订阅消息
async function sendSubscribeMessage(openid) {
  try {
    const token = await getAccessToken();
    const data = {
      character_string1: { value: "ORD20260114001" },     // 订单编号
      thing2:           { value: "会议纪要生成" },        // 服务类型
      time3:            { value: "2026-01-14 15:30" },   // 完成时间（建议用标准格式）
      thing4:           { value: "您可前往「我的服务」查看完整内容" } // 温馨提示
    };
    console.log('使用的 Access Token:', token);
    const messageData = {
      touser: openid,
      template_id: '3WMpBjFAmB800BHsP3Kzud_7OkSaY6kpO599EZEkg9Y',
      page: 'pages/service/detail?orderId=123456',
      data: data,
    };
    
    console.log('发送消息数据:', JSON.stringify(messageData, null, 2));
    
    const url = `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${token}`;
    
    const response = await axios.post(url, messageData);
    const result = response.data;
    
    console.log('微信接口返回:', result);
    
    if (result.errcode === 0) {
      return {
        success: true,
        msgid: result.msgid,
        message: '发送成功'
      };
    } else {
      return {
        success: false,
        errorCode: result.errcode,
        errorMsg: getErrorMsg(result.errcode),
        message: result.errmsg
      };
    }
    
  } catch (error) {
    console.error('发送消息失败:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

// 接口1：测试发送消息
app.post('/api/send-subscribe-msg', async (req, res) => {
  try {
    const { openid } = req.body;
    
    if (!openid) {
      return res.json({ 
        success: false, 
        error: '缺少 openid 参数' 
      });
    }
    
    console.log('收到发送请求，openid:', openid);
    
    // 调用你的发送函数
    const result = await sendSubscribeMessage(openid);
    
    res.json(result);
    
  } catch (error) {
    console.error('接口调用失败:', error);
    res.json({ 
      success: false, 
      error: error.message 
    });
  }
});

app.post('/api/log', (req, res) => {
  const bodyData = req.body;
  const contentType = req.headers['content-type'];
  
  console.log('======= POST请求接收到的数据 =======');
  console.log('时间:', new Date().toISOString());
  console.log('Content-Type:', contentType);
  console.log('请求体数据:', bodyData);
  console.log('请求头:', req.headers);
  console.log('===================================\n');
  
  res.json({
    success: true,
    message: '数据已打印到控制台',
    receivedData: bodyData,
    contentType: contentType
  });
})

app.post('/api/decrypt-phone', async (req, res) => {
  console.log('请求体:', req.body);
  const { code, encryptedData, iv } = req.body;

  try {
    // 1. 用 code 换取 session_key
    const tokenRes = await axios.get(
      `https://api.weixin.qq.com/sns/jscode2session?appid=${APPID}&secret=${APPSECRET}&js_code=${code}&grant_type=authorization_code`
    );
    console.log('微信接口返回:', tokenRes.data);
    const { session_key, openid, errcode, errmsg } = tokenRes.data;
    
    // 检查是否有错误
    if (errcode) {
      console.error('微信接口错误:', errcode, errmsg);
      return res.json({ success: false, error: `微信接口错误: ${errmsg}` });
    }
    
    if (!session_key) {
      return res.json({ success: false, error: '获取 session_key 失败' });
    }

    // 2. 解密手机号 - 尝试两种方法
    let decryptedData;
    try {
      decryptedData = decryptWechatData(encryptedData, iv, session_key);
    } catch (err) {
      console.log('第一种解密方法失败，尝试备用方法...');
      decryptedData = decryptWechatDataSimple(encryptedData, iv, session_key);
    }
    
    const phoneNumber = decryptedData.phoneNumber;
    if (!phoneNumber) {
      console.error('解密数据中没有找到 phoneNumber:', decryptedData);
      return res.json({ success: false, error: '解密后未找到手机号' });
    }

    // 3. （可选）保存到数据库：openid ↔ phoneNumber
    console.log('解密成功 - 用户手机号:', phoneNumber, 'OpenID:', openid);

    res.json({ 
      success: true, 
      phone: phoneNumber,
      openid: openid 
    });
  } catch (err) {
    console.error('解密失败:', err);
    // 返回更详细的错误信息
    res.json({ 
      success: false, 
      error: err.message || '解密异常',
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

app.post('/api/getOpenid', async (req, res) => {
  const { code } = req.body;
  try {
    const wxRes = await axios.get(
      `https://api.weixin.qq.com/sns/jscode2session?appid=${APPID}&secret=${APPSECRET}&js_code=${code}&grant_type=authorization_code`
    );

    const { openid, session_key, errcode, errmsg } = wxRes.data;

    if (errcode) {
      return res.status(400).json({ error: errmsg || '获取 openid 失败' });
    }

    // 建议：此时可以生成自定义登录态（如 token），关联 openid 存入数据库
    res.json({ openid });
  } catch (error) {
    console.error('请求微信接口失败:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ===== API：创建私密分享活动 ID =====
app.post('/api/create-private-share', async (req, res) => {
  try {
    const { businessId, openId } = req.body; // ⚠️ 需要用户的 openid！

    if (!businessId || !openId) {
      return res.status(400).json({ error: '缺少 businessId 或 openId' });
    }

    const accessToken = await getAccessToken();

    // ✅ 使用 GET 请求，拼接 openid 到 URL
    const url = `https://api.weixin.qq.com/cgi-bin/message/wxopen/activityid/create?access_token=${accessToken}&openid=${openId}`;
    
    const wxRes = await axios.get(url); // ← 注意是 GET！
    const data = wxRes.data;

    if (data.errcode) {
      console.error('微信接口错误:', data);
      return res.status(500).json({ error: '创建失败', wxError: data });
    }

    const { activity_id, expiration_time } = data;

    // 保存映射：activity_id → businessId + openid
    // activityDb.set(activity_id, {
    //   businessId,
    //   creatorOpenid: userOpenid,
    //   expireAt: expiration_time * 1000 // 转为毫秒
    // });

    res.json({
      success: true,
      activityId: activity_id
    });

  } catch (err) {
    console.error('创建私密分享失败:', err.message);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 新增订单接口
app.post('/orders', async (req, res) => {
  const { userId, items, total } = req.body;
  db.addOrder(userId, items, total, async (err, result) => {
    if (err) return res.status(500).json({ error: '新增订单失败', details: err });
    // 下单成功后清空购物车
    const cartKey = `cart:${userId}`;
    try {
      await redisClient.del(cartKey);
    } catch (e) {
      // 清空失败不影响下单
      console.error('清空购物车失败:', e);
    }
    res.json({ success: true, orderId: result.insertId });
  });
});

// 查询订单及明细接口，支持 userId 查询
app.get('/orders', (req, res) => {
  const userId = req.query.userId;
  let sql = `SELECT o.id, o.order_number, o.total, o.created_at, oi.product_id, oi.quantity, p.name as product_name
             FROM orders o
             LEFT JOIN order_items oi ON o.id = oi.order_id
             LEFT JOIN products p ON oi.product_id = p.id`;
  const params = [];
  if (userId) {
    sql += ' WHERE o.user_id = ?';
    params.push(userId);
  } 
  sql += ' ORDER BY o.id DESC';
  db.query(sql, params, (err, results) => {
    if (err) return res.status(500).json({ error: '查询失败', details: err });
    // 整理为订单数组
    const orderMap = {};
    results.forEach(row => {
      if (!orderMap[row.id]) {
        orderMap[row.id] = {
          id: row.id,
          order_number: row.order_number,
          total: row.total,
          created_at: row.created_at,
          items: []
        };
      }
      if (row.product_id) {
        orderMap[row.id].items.push({
          product_id: row.product_id,
          product_name: row.product_name,
          quantity: row.quantity
        });
      }
    });
    res.json(Object.values(orderMap));
  });
});

// 新增商品接口
app.post('/products', (req, res) => {
  const { name, category, price, stock, description } = req.body;
  if (!name || price == null || stock == null) {
    return res.json({ success: false, error: '商品名称、价格、库存不能为空' });
  }
  const sql = 'INSERT INTO products (name, category, price, stock, description, created_at) VALUES (?, ?, ?, ?, ?, NOW())';
  db.query(sql, [name, category, price, stock, description], (err, result) => {
    if (err) return res.json({ success: false, error: err.message });
    res.json({ success: true, productId: result.insertId });
  });
});


// 商品上架/下架接口
app.patch('/products/:id', (req, res) => {
  const id = req.params.id;
  const { is_active } = req.body;
  if (typeof is_active !== 'boolean') {
    return res.json({ success: false, error: 'is_active 必须为布尔值' });
  }
  const sql = 'UPDATE products SET is_active = ? WHERE id = ?';
  db.query(sql, [is_active, id], (err, result) => {
    if (err) return res.json({ success: false, error: err.message });
    if (result.affectedRows === 0) return res.json({ success: false, error: '商品不存在' });
    res.json({ success: true });
  });
});

// 销售额统计接口
app.get('/stats/sales', (req, res) => {
  const sql = 'SELECT SUM(total) AS totalSales FROM orders';
  db.query(sql, [], (err, results) => {
    if (err) return res.status(500).json({ error: '统计失败', details: err });
    res.json({ totalSales: results[0].totalSales || 0 });
  });
});
// 商品库存统计接口
app.get('/stats/stock', (req, res) => {
  const sql = 'SELECT SUM(stock) AS totalStock FROM products';
  db.query(sql, [], (err, results) => {
    if (err) return res.status(500).json({ error: '统计失败', details: err });
    res.json({ totalStock: results[0].totalStock || 0 });
  });
});
// 获取所有优惠券接口
app.get('/coupons', (req, res) => {
  const sql = 'SELECT * FROM coupon';
  db.query(sql, [], (err, results) => {
    if (err) return res.json({ success: false, error: err.message });
    res.json(results);
  });
});

// 用户领取优惠券接口
app.post('/user_coupon', (req, res) => {
  const { user_id, coupon_id } = req.body;
  if (!user_id || !coupon_id) {
    return res.json({ success: false, error: '参数不完整' });
  }
  // 检查是否已领取
  const checkSql = 'SELECT id FROM user_coupon WHERE user_id = ? AND coupon_id = ?';
  db.query(checkSql, [user_id, coupon_id], (err, results) => {
    if (err) return res.json({ success: false, error: err.message });
    if (results.length > 0) {
      return res.json({ success: false, error: '已领取过该优惠券' });
    }
    // 插入领取记录
    const insertSql = 'INSERT INTO user_coupon (user_id, coupon_id, status, claimed_at) VALUES (?, ?, \'unused\', NOW())';
    db.query(insertSql, [user_id, coupon_id], (err2) => {
      if (err2) return res.json({ success: false, error: err2.message });
      res.json({ success: true });
    });
  });
});
// 查询用户已领取的优惠券及券信息
app.get('/user_coupon', (req, res) => {
  const userId = req.query.user_id;
  if (!userId) return res.json([]);
  const sql = `
    SELECT uc.id, uc.status, uc.claimed_at, uc.used_at, c.title, c.amount, c.condition_text, c.valid_from, c.valid_to
    FROM user_coupon uc
    JOIN coupon c ON uc.coupon_id = c.id
    WHERE uc.user_id = ?
    ORDER BY uc.claimed_at DESC
  `;
  db.query(sql, [userId], (err, results) => {
    if (err) return res.json([]);
    res.json(results);
  });
});
// 获取当前登录用户信息
app.get('/me', (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    res.json({ user: req.user });
  } else {
    res.json({ user: null });
  }
});
app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});