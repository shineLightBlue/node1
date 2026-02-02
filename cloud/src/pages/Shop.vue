<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { useRouter } from 'vue-router';

const products = ref([]);
const loading = ref(true);
const error = ref(null);
const router = useRouter();


// 动态获取当前登录用户ID
const userId = ref(null);

onMounted(async () => {
  await fetchCurrentUser();
  try {
    const res = await axios.get('http://localhost:3000/products', { withCredentials: true });
    // 只显示上架商品
    products.value = res.data.filter(item => item.is_active !== 0);
  } catch (err) {
    error.value = err.message || '请求失败';
  } finally {
    loading.value = false;
  }
});

async function fetchCurrentUser() {
  try {
    const res = await axios.get('http://localhost:3000/me', { withCredentials: true });
    if (res.data && res.data.user && res.data.user.id) {
      userId.value = res.data.user.id;
    } else {
      userId.value = null;
    }
  } catch (err) {
    userId.value = null;
  }
}
async function addToCart(product, e) {
  e.stopPropagation();
  if (!userId.value) {
    window.alert('请先登录');
    return;
  }
  try {
    // 尝试添加到购物车，后端应处理已存在则数量+1，否则插入新记录
    const res = await axios.post('http://localhost:3000/cart', {
      user_id: userId.value,
      product_id: product.id,
      quantity: 1
    }, { withCredentials: true });
    if (res.data.success) {
      window.alert('已加入购物车');
    } else {
      window.alert(res.data.error || '加入购物车失败');
    }
  } catch (err) {
    window.alert(err.message || '请求异常');
  }
}



function goToDetail(id) {
  router.push(`/shop/${id}`);
}
</script>

<template>
  <div class="shop-container">
    <h1>商城</h1>
    <div v-if="loading">加载中...</div>
    <div v-else-if="error">{{ error }}</div>
    <div v-else class="product-list">
      <div
        v-for="item in products"
        :key="item.id"
        class="product-card"
        @click="goToDetail(item.id)"
        style="cursor:pointer; transition:box-shadow 0.2s; position:relative;"
      >
        <img :src="item.image_url" :alt="item.name" class="product-image" />
        <button
          class="cart-btn"
          title="加入购物车"
          @click="addToCart(item, $event)"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="#409eff">
            <path d="M7 20c-1.1 0-1.99.9-1.99 2S5.9 24 7 24s2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-1.99.9-1.99 2S15.9 24 17 24s2-.9 2-2-.9-2-2-2zM7.16 16l.84-2h7.99c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 5H5.21l-.94-2H0v2h2l3.6 7.59-1.35 2.44C3.52 16.37 4.48 18 6 18h12v-2H7.42c-.14 0-.25-.11-.25-.25z"/>
          </svg>
        </button>
        <div class="product-info">
          <h2 class="product-name">{{ item.name }}</h2>
          <p class="product-category">分类：{{ item.category }}</p>
          <p class="product-price">价格：¥{{ item.price }}</p>
          <p class="product-stock">库存：{{ item.stock }}</p>
          <p class="product-desc">{{ item.description }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.shop-container {
  max-width: 1000px;
  margin: 0 auto;
  padding: 32px 16px;
}
.product-list {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  justify-content: flex-start;
}
.product-card {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
  width: 240px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: box-shadow 0.2s;
  position: relative;
}
.product-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.15);
}
.cart-btn {
  position: absolute;
  right: 12px;
  bottom: 12px;
  background: #fff;
  border: none;
  border-radius: 50%;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
  z-index: 2;
}
.cart-btn:hover {
  background: #f0f6ff;
}
.product-image {
  width: 180px;
  height: 180px;
  object-fit: contain;
  margin-bottom: 12px;
}
.product-info {
  width: 100%;
  text-align: left;
}
.product-name {
  font-size: 1.2rem;
  margin: 0 0 4px 0;
}
.product-category,
.product-price,
.product-stock,
.product-desc {
  font-size: 0.95rem;
  margin: 2px 0;
  color: #555;
}
</style>
