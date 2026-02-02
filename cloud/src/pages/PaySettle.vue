<template>
  <div class="pay-settle-page">
    <h2>支付结算</h2>
    <div v-if="loading">加载中...</div>
    <div v-else-if="error">{{ error }}</div>
    <div v-else>
      <div class="order-info">
        <div>订单号：{{ order.order_number }}</div>
        <div>总金额：￥{{ order.total }}</div>
        <div>下单时间：{{ order.created_at }}</div>
        <div>商品明细：</div>
        <ul>
          <li v-for="item in order.items" :key="item.product_id">
            {{ item.product_name }} × {{ item.quantity }}
          </li>
        </ul>
      </div>
      <div class="coupon-select">
        <h3>选择优惠券</h3>
        <div v-if="userCoupons.length === 0">暂无可用优惠券</div>
        <el-radio-group v-else v-model="selectedCouponId">
          <el-radio v-for="coupon in userCoupons" :key="coupon.id" :label="coupon.id">
            {{ coupon.title }}（面额：{{ coupon.amount }}元，有效期：{{ coupon.valid_from }} ~ {{ coupon.valid_to }}）
          </el-radio>
        </el-radio-group>
      </div>
      <div class="pay-action" style="margin-top:24px;">
        <el-button type="primary" @click="handlePay">确认支付</el-button>
      </div>
      <div v-if="payResult" style="margin-top:16px;color:#409eff;">
        {{ payResult }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import axios from 'axios';

const route = useRoute();
const orderId = route.query.orderId;
const userId = 1;
const order = ref({});
const loading = ref(true);
const error = ref(null);
const userCoupons = ref([]);
const selectedCouponId = ref(null);
const payResult = ref('');

onMounted(async () => {
  try {
    // 获取订单详情
    const res = await axios.get(`http://localhost:3000/orders?orderId=${orderId}`);
    if (Array.isArray(res.data) && res.data.length > 0) {
      order.value = res.data[0];
    } else {
      error.value = '订单不存在';
      return;
    }
    // 获取用户优惠券
    const couponRes = await axios.get(`http://localhost:3000/user_coupon?user_id=${userId}`);
    userCoupons.value = couponRes.data.filter(c => c.status === 'unused');
  } catch (err) {
    error.value = err.message || '加载失败';
  } finally {
    loading.value = false;
  }
});

async function handlePay() {
  const coupon = userCoupons.value.find(c => c.id === selectedCouponId.value);
  let finalAmount = order.value.total;
  let msg = '';
  if (coupon) {
    finalAmount = Math.max(0, finalAmount - coupon.amount);
    msg = `支付成功！已使用优惠券：${coupon.title}（面额：${coupon.amount}元）`;
  } else {
    msg = '支付成功！未使用优惠券。';
  }
  msg += ` 实付金额：￥${finalAmount}`;
  payResult.value = msg;
}
</script>

<style scoped>
.pay-settle-page {
  max-width: 600px;
  margin: 0 auto;
  padding: 32px 16px;
}
.order-info {
  margin-bottom: 24px;
  background: #f8f8f8;
  padding: 16px;
  border-radius: 8px;
}
.coupon-select {
  margin-bottom: 16px;
}
</style>
