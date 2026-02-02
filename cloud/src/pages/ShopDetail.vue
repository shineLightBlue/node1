<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';

const route = useRoute();
const router = useRouter();
const product = ref(null);
const loading = ref(true);
const error = ref(null);

onMounted(async () => {
	const id = route.params.id;
	if (!id) {
		error.value = '未指定商品ID';
		loading.value = false;
		return;
	}
	try {
		const res = await axios.get(`http://localhost:3000/products`);
		const found = res.data.find(item => item.id == id && item.is_active !== false);
		if (!found) {
			error.value = '商品不存在或已下架';
		} else {
			product.value = found;
		}
	} catch (err) {
		error.value = err.message || '请求失败';
	} finally {
		loading.value = false;
	}
});
</script>

<template>
	<div class="detail-container">
		<el-button  type="primary" @click="router.back()" style="margin-bottom: 16px;">返回</el-button>
		<div v-if="loading">加载中...</div>
		<div v-else-if="error">{{ error }}</div>
		<div v-else-if="product" class="product-detail">
			<img :src="product.image_url" :alt="product.name" class="detail-image" />
			<div class="detail-info">
				<h2>{{ product.name }}</h2>
				<p>分类：{{ product.category }}</p>
				<p>价格：<strong style="color:#e4393c">¥{{ product.price }}</strong></p>
				<p>库存：{{ product.stock }}</p>
				<p>描述：{{ product.description }}</p>
			</div>
		</div>
	</div>
</template>

<style scoped>
.detail-container {
	max-width: 800px;
	margin: 0 auto;
	padding: 32px 16px;
}
.product-detail {
	display: flex;
	gap: 32px;
	align-items: flex-start;
	background: #fff;
	border-radius: 12px;
	box-shadow: 0 2px 8px rgba(0,0,0,0.08);
	padding: 24px;
}
.detail-image {
	width: 320px;
	height: 320px;
	object-fit: contain;
	border-radius: 8px;
	background: #f7f7f7;
}
.detail-info {
	flex: 1;
	font-size: 1.1rem;
}
.detail-info h2 {
	margin: 0 0 12px 0;
}
</style>
