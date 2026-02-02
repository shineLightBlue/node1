<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { ElTable, ElTableColumn, ElButton } from 'element-plus';
import { useRoute, useRouter } from 'vue-router';


const orders = ref([]);
const loading = ref(true);
const error = ref(null);
const route = useRoute();
const router = useRouter();



onMounted(async () => {
  try {
    // 获取 userId 查询参数
    const userId = route.query.userId || 1;
    // 假设后端支持 /orders?userId=1 查询
    const url = userId ? `http://localhost:3000/orders?userId=${userId}` : 'http://localhost:3000/orders';
    const res = await axios.get(url);
    orders.value = res.data;
  } catch (err) {
    error.value = err.message || '请求失败';
  } finally {
    loading.value = false;
  }
});
// 支付功能（弹窗选择优惠券）
function payOrder(order) {
  // 直接跳转到支付结算页面，传递订单ID
  router.push({ path: '/pay-settle', query: { orderId: order.id } });
}
</script>

<template>
  <h2>订单列表</h2>
  <div v-if="loading">正在加载...</div>
  <div v-else-if="error">加载失败: {{ error }}</div>
  <el-table v-else :data="orders" style="width: 100%;">
    <el-table-column prop="order_number" label="订单号" width="180" />
    <el-table-column prop="total" label="总金额" width="100">
      <template #default="{ row }">￥{{ row.total }}</template>
    </el-table-column>
    <el-table-column prop="created_at" label="下单时间" width="180" />
    <el-table-column label="商品明细">
      <template #default="{ row }">
        <ul style="margin:0;padding:0;list-style:none;">
          <li v-for="item in row.items" :key="item.product_id">
            {{ item.product_name }} × {{ item.quantity }}
          </li>
        </ul>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="120">
      <template #default="{ row }">
        <el-button type="primary" size="small" @click="payOrder(row)">支付</el-button>
      </template>
    </el-table-column>
  </el-table>
</template>

<style scoped>
</style>
