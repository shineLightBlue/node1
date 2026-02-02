<template>
  <div class="coupon-page">
    <h2>优惠券中心</h2>
    <div class="coupon-tabs">
      <button v-for="tab in tabs" :key="tab.value" :class="{active: currentTab === tab.value}" @click="currentTab = tab.value">
        {{ tab.label }}
      </button>
    </div>
    <div class="coupon-list">
      <div v-for="coupon in filteredCoupons" :key="coupon.id" class="coupon-card" :class="coupon.status">
        <div class="amount">￥{{ coupon.amount }}</div>
        <div class="info">
          <div class="title">{{ coupon.title }}</div>
          <div class="condition">{{ coupon.condition }}</div>
          <div class="valid">有效期：{{ coupon.validFrom }} - {{ coupon.validTo }}</div>
        </div>
        <button v-if="coupon.status === 'available' && !coupon.claimed" @click="claimCoupon(coupon)">领取</button>
        <button v-else-if="coupon.status === 'available' && coupon.claimed" disabled>已领取</button>
        <button v-else-if="coupon.status === 'used'" disabled>已使用</button>
        <button v-else disabled>已过期</button>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios';
export default {
  name: 'Coupon',
  data() {
    return {
      tabs: [
        { label: '全部', value: 'all' },
        { label: '可用', value: 'available' },
        { label: '已使用', value: 'used' },
        { label: '已过期', value: 'expired' },
      ],
      currentTab: 'all',
      coupons: [],
      userId: null
    };
  },
  computed: {
    filteredCoupons() {
      if (this.currentTab === 'all') return this.coupons;
      return this.coupons.filter(c => c.status === this.currentTab);
    },
  },
  methods: {
    async fetchCurrentUser() {
      try {
        const res = await axios.get('http://localhost:3000/me', { withCredentials: true });
        if (res.data && res.data.user && res.data.user.id) {
          this.userId = res.data.user.id;
        } else {
          this.userId = null;
        }
      } catch (err) {
        this.userId = null;
      }
    },
    async claimCoupon(coupon) {
      if (!this.userId) {
        alert('请先登录');
        return;
      }
      try {
        const res = await axios.post('http://localhost:3000/user_coupon', {
          user_id: this.userId,
          coupon_id: coupon.id
        });
        if (res.data && res.data.success) {
          coupon.claimed = true;
          this.$forceUpdate();
          alert('领取成功！请在结算时使用该优惠券。');
        } else {
          alert(res.data.error || '领取失败');
        }
      } catch (e) {
        alert('领取异常');
      }
    },
    async fetchCoupons() {
      try {
        const res = await axios.get('http://localhost:3000/coupons');
        // 假设后端返回字段与前端一致，否则需做字段映射
        this.coupons = res.data.map(item => ({
          id: item.id,
          title: item.title,
          amount: item.amount,
          condition: item.condition_text,
          validFrom: item.valid_from,
          validTo: item.valid_to,
          status: item.status,
        }));
      } catch (e) {
        this.coupons = [];
      }
    }
  },
  async mounted() {
    await this.fetchCurrentUser();
    this.fetchCoupons();
  }
};
</script>

<style scoped>
.coupon-page {
  max-width: 600px;
  margin: 0 auto;
  padding: 24px;
}
.coupon-tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}
.coupon-tabs button {
  padding: 8px 20px;
  border: none;
  background: #f0f0f0;
  cursor: pointer;
  border-radius: 4px;
}
.coupon-tabs .active {
  background: #409eff;
  color: #fff;
}
.coupon-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.coupon-card {
  display: flex;
  align-items: center;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  padding: 16px;
  gap: 20px;
}
.coupon-card .amount {
  font-size: 32px;
  color: #ff5722;
  font-weight: bold;
  min-width: 80px;
}
.coupon-card .info {
  flex: 1;
}
.coupon-card .title {
  font-size: 18px;
  font-weight: 500;
}
.coupon-card .condition {
  color: #888;
  margin: 4px 0;
}
.coupon-card .valid {
  font-size: 12px;
  color: #bbb;
}
.coupon-card button {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  cursor: pointer;
}
.coupon-card.used,
.coupon-card.expired {
  opacity: 0.6;
}
.coupon-card button[disabled] {
  background: #ccc;
  cursor: not-allowed;
}
</style>
