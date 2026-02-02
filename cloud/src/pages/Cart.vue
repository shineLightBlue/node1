<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// 动态获取当前登录用户ID
const userId = ref(null);
const cartItems = ref([]);
const loading = ref(true);
const error = ref(null);

onMounted(async () => {
	await fetchCurrentUser();
	if (userId.value) {
		await fetchCart();
	} else {
		error.value = '请先登录';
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

async function fetchCart() {
	loading.value = true;
	try {
		const res = await axios.get(`http://localhost:3000/cart?user_id=${userId.value}`, { withCredentials: true });
		cartItems.value = res.data;
	} catch (err) {
		error.value = err.message || '请求失败';
	} finally {
		loading.value = false;
	}
}

async function removeFromCart(itemId) {
  try {
    await axios.delete(`http://localhost:3000/cart/${itemId}`);
    cartItems.value = cartItems.value.filter(item => item.id !== itemId);
  } catch (err) {
    error.value = err.message || '删除失败';
  }
}

async function submitOrder() {
	if (!userId.value) {
		alert('请先登录');
		return;
	}
	if (cartItems.value.length === 0) {
		alert('购物车为空，无法下单');
		return;
	}
	const items = cartItems.value.map(item => ({ productId: item.product_id || item.id, quantity: item.quantity }));
	const total = cartItems.value.reduce((sum, item) => sum + item.price * item.quantity, 0);
	try {
		const res = await axios.post('http://localhost:3000/orders', {
			userId: userId.value,
			items,
			total
		}, { withCredentials: true });
		if (res.data && res.data.success) {
			alert('下单成功，订单号：' + res.data.orderId);
			cartItems.value = [];
			// 可选：跳转到订单页
			// window.location.href = '/orders';
		} else {
			alert(res.data.error || '下单失败');
		}
	} catch (e) {
		alert('下单异常');
	}
}
</script>

<template>
	<div class="cart-container">
		<h2>我的购物车</h2>
		<div v-if="loading">加载中...</div>
		<div v-else-if="error">{{ error }}</div>
		<div v-else>
			<el-table :data="cartItems" style="width: 100%; max-width: 900px;">
				<el-table-column label="商品" width="200" align="center">
					<template #default="{ row }">
						<div style="display: flex; flex-direction: column; align-items: center; justify-content: center;">
							<img :src="row.image_url" :alt="row.name" style="width:60px;height:60px;object-fit:cover;border-radius:6px;margin-bottom:4px;" />
							<span>{{ row.name }}</span>
						</div>
					</template>
				</el-table-column>
				<el-table-column label="单价" prop="price" width="100">
					<template #default="{ row }">¥{{ row.price }}</template>
				</el-table-column>
				<el-table-column label="数量" prop="quantity" width="80" />
				<el-table-column label="小计" width="100">
					<template #default="{ row }">¥{{ (row.price * row.quantity).toFixed(2) }}</template>
				</el-table-column>
				<el-table-column label="操作" width="100">
					<template #default="{ row }">
						<el-button type="danger" size="small" @click="removeFromCart(row.id)">删除</el-button>
					</template>
				</el-table-column>
			</el-table>
			<div style="margin-top: 16px; text-align: right; font-size: 1.1rem;">
				总计：<strong style="color:#e4393c">¥{{ cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2) }}</strong>
				<el-button type="primary" style="margin-left: 24px;" @click="submitOrder">下单</el-button>
			</div>
		</div>
	</div>
</template>

<style scoped>
.cart-container {
	max-width: 1000px;
	margin: 0 auto;
	padding: 32px 16px;
}
</style>
