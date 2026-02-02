<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { ElMessage } from 'element-plus';

// 假设当前登录用户ID为1，实际应从登录信息获取
const userId = 1;
const addresses = ref([]);
const loading = ref(true);
const error = ref(null);

onMounted(async () => {
	await fetchAddresses();
});

async function fetchAddresses() {
	loading.value = true;
	try {
		const res = await axios.get(`http://localhost:3000/user/${userId}/addresses`);
		addresses.value = res.data;
	} catch (err) {
		error.value = err.message || '请求失败';
	} finally {
		loading.value = false;
	}
}

async function setDefaultAddress(id) {
	try {
		const res = await axios.patch(`http://localhost:3000/user/address/${id}/default`);
		if (res.data.success) {
			ElMessage.success('设置默认地址成功');
			await fetchAddresses();
		} else {
			ElMessage.error(res.data.error || '设置失败');
		}
	} catch (err) {
		ElMessage.error(err.message || '请求异常');
	}
}
</script>

<template>
	<div class="address-container">
		<h2>地址管理</h2>
		<div v-if="loading">加载中...</div>
		<div v-else-if="error">{{ error }}</div>
		<div v-else>
			<el-table :data="addresses" style="width: 100%; max-width: 800px;">
				<el-table-column label="收件人" prop="receiver_name" />
				<el-table-column label="电话" prop="receiver_phone" />
				<el-table-column label="地址" >
					<template #default="{ row }">
						{{ row.province }}{{ row.city }}{{ row.district }}{{ row.detail }}
					</template>
				</el-table-column>
				<el-table-column label="默认地址" width="100">
					<template #default="{ row }">
						<el-tag v-if="row.is_default" type="success">默认</el-tag>
					</template>
				</el-table-column>
				<el-table-column label="操作" width="120">
					<template #default="{ row }">
						<el-button v-if="!row.is_default" size="small" @click="setDefaultAddress(row.id)">设为默认</el-button>
					</template>
				</el-table-column>
			</el-table>
		</div>
	</div>
</template>

<style scoped>
.address-container {
	max-width: 900px;
	margin: 0 auto;
	padding: 32px 16px;
}
</style>
