<script setup>
import { ref, onMounted, nextTick } from 'vue';
import * as echarts from 'echarts';
import axios from 'axios';
import 'element-plus/dist/index.css';
import { ElTable, ElTableColumn, ElInputNumber, ElButton, ElMessage, ElDialog, ElForm, ElFormItem, ElInput, ElSelect, ElOption, ElImage } from 'element-plus';
import { useRouter } from 'vue-router';

const users = ref([]);
const loading = ref(true);
const error = ref(null);


const products = ref([]); // 全部商品
const filteredProducts = ref([]); // 搜索后商品
const productLoading = ref(true);
const productError = ref(null);
const quantities = ref([]);
const total = ref(0);
const totalSales = ref(0);
const searchName = ref('');

// ECharts相关
const chartRef = ref(null);
let chartInstance = null;

function renderStockChart() {
  // 取库存最多的前10商品
  const topProducts = [...products.value]
    .sort((a, b) => b.stock - a.stock)
    .slice(0, 10);
  const names = topProducts.map(p => p.name);
  const stocks = topProducts.map(p => p.stock);
  if (!chartInstance && chartRef.value) {
    chartInstance = echarts.init(chartRef.value);
  }
  if (chartInstance) {
    chartInstance.setOption({
      title: { text: '商品库存Top10', left: 'center' },
      tooltip: {},
      xAxis: { type: 'category', data: names },
      yAxis: { type: 'value' },
      series: [{
        name: '库存',
        type: 'bar',
        data: stocks,
        itemStyle: { color: '#409EFF' }
      }]
    });
  }
}

function handleSearch() {
  const keyword = searchName.value.trim().toLowerCase();
  if (!keyword) {
    filteredProducts.value = products.value;
    return;
  }
  filteredProducts.value = products.value.filter(p => p.name && p.name.toLowerCase().includes(keyword));
}

// 上下架操作 loading 状态
const statusLoading = ref({});

// 上下架操作
async function toggleProductStatus(product) {
  statusLoading.value[product.id] = true;
  try {
    const res = await axios.patch(`http://localhost:3000/products/${product.id}`, {
      is_active: !product.is_active
    });
    if (res.data.success) {
      product.is_active = !product.is_active;
      ElMessage.success(product.is_active ? '上架成功' : '下架成功');
    } else {
      ElMessage.error(res.data.error || '操作失败');
    }
  } catch (err) {
    ElMessage.error(err.message || '操作异常');
  } finally {
    statusLoading.value[product.id] = false;
  }
}


const userCoupons = ref([]);
const userCouponLoading = ref(false);
const userCouponError = ref(null);
const userId = ref(null);
const router = useRouter();

// 获取当前登录用户信息
async function fetchCurrentUser() {
  try {
    const res = await axios.get('http://localhost:3000/me', { withCredentials: true });
    if (res.data && res.data.user && res.data.user.id) {
      userId.value = res.data.user.id;
    }
  } catch (err) {
    userId.value = null;
  }
}

onMounted(async () => {
  await fetchCurrentUser();
  // 用户优惠券
  userCouponLoading.value = true;
  try {
    if (userId.value) {
      const res = await axios.get(`http://localhost:3000/user_coupon?user_id=${userId.value}`, { withCredentials: true });
      userCoupons.value = res.data;
    } else {
      userCoupons.value = [];
    }
  } catch (err) {
    userCouponError.value = err.message || '优惠券请求失败';
  } finally {
    userCouponLoading.value = false;
  }
  // 用户列表
  try {
    const res = await axios.get('http://localhost:3000/users', { withCredentials: true });
    users.value = res.data;
  } catch (err) {
    error.value = err.message || '请求失败';
  } finally {
    loading.value = false;
  }
  // 商品列表
  try {
    const res = await axios.get('http://localhost:3000/products', { withCredentials: true });
    products.value = res.data;
    filteredProducts.value = res.data;
    quantities.value = products.value.map(() => 0);
    renderStockChart();
  } catch (err) {
    productError.value = err.message || '商品请求失败';
  } finally {
    productLoading.value = false;
  }
  try {
    const res = await axios.get('http://localhost:3000/stats/sales', { withCredentials: true });
    totalSales.value = res.data.totalSales;
  } catch (err) {
    totalSales.value = '统计失败';
  }
});

function updateTotal() {
  total.value = products.value.reduce((sum, p, idx) => {
    return sum + p.price * quantities.value[idx];
  }, 0);
}

function buy() {
  updateTotal();
  if (!userId.value) {
    alert('请先登录');
    return;
  }
  const orderItems = products.value.map((p, idx) => ({ productId: p.id, quantity: quantities.value[idx] })).filter(i => i.quantity > 0);
  if (orderItems.length === 0) {
    alert('请选择商品数量');
    return;
  }
  axios.post('http://localhost:3000/orders', {
    userId: userId.value,
    items: orderItems,
    total: total.value
  }, { withCredentials: true }).then(res => {
    if (res.data.success) {
      alert('下单成功，订单号：' + res.data.orderId + '\n总金额：' + total.value + ' 元');
    } else {
      alert('下单失败：' + (res.data.error || '未知错误'));
    }
  }).catch(err => {
    alert('下单异常：' + (err.message || '未知错误'));
  });
}

function goToOrders() {
  if (!userId.value) {
    alert('请先登录');
    return;
  }
  router.push({ path: '/orders', query: { userId: userId.value } });
}

const showAddDialog = ref(false);
const addForm = ref({
  name: '',
  category: '',
  price: 0,
  stock: 0,
  description: ''
});
const addLoading = ref(false);

const categoryOptions = [
  '手机',
  '笔记本电脑',
  '电视',
  '耳机',
  '平板电脑'
];

function openAddDialog() {
  addForm.value = { name: '', category: '', price: 0, stock: 0, description: '' };
  showAddDialog.value = true;
}
function handleAddProduct() {
  addLoading.value = true;
  axios.post('http://localhost:3000/products', addForm.value, { withCredentials: true })
    .then(res => {
      if (res.data.success) {
        ElMessage.success('新增商品成功');
        showAddDialog.value = false;
        // 刷新商品列表
        return axios.get('http://localhost:3000/products');
      } else {
        ElMessage.error(res.data.error || '新增失败');
      }
    })
    .then(res => {
      if (res) products.value = res.data;
    })
    .catch(err => {
      ElMessage.error(err.message || '新增异常');
    })
    .finally(() => {
      addLoading.value = false;
    });
}
</script>

<template>
  <el-button type="success" @click="goToOrders" style="margin-bottom: 20px;">查看我的订单</el-button>
  <el-button type="warning" @click="router.push('/shop')" style="margin-bottom: 20px;">进入商城</el-button>
  <el-button type="info" @click="router.push('/address')" style="margin-bottom: 20px; margin-left: 8px;">地址管理</el-button>
  <el-button type="primary" @click="router.push('/cart')" style="margin-bottom: 20px; margin-left: 8px;">购物车</el-button>
  <el-button type="danger" @click="router.push('/coupon')" style="margin-bottom: 20px; margin-left: 8px;">优惠券中心</el-button>

  <div style="margin-bottom: 16px; max-width: 400px;">
    <el-card>
      <div>商城总销售额：<strong>{{ totalSales }}</strong> 元</div>
    </el-card>
  </div>
  <div style="margin-bottom: 24px; max-width: 700px;">
    <el-card>
      <div ref="chartRef" style="width: 100%; height: 350px;"></div>
    </el-card>
  </div>
  <h2>我的优惠券</h2>
  <div v-if="userCouponLoading">优惠券加载中...</div>
  <div v-else-if="userCouponError">加载失败: {{ userCouponError }}</div>
  <ul v-else>
    <li v-for="coupon in userCoupons" :key="coupon.id">
      <span>{{ coupon.title }}（面额：{{ coupon.amount }}元，状态：{{ coupon.status }}，有效期：{{ coupon.valid_from }} ~ {{ coupon.valid_to }}）</span>
    </li>
    <li v-if="userCoupons.length === 0">暂无优惠券</li>
  </ul>

  <h2>用户列表</h2>
  <div v-if="loading">正在加载...</div>
  <div v-else-if="error">加载失败: {{ error }}</div>
  <ul v-else>
    <li v-for="user in users" :key="user.id">
      {{ user.name || user.username || user.id }}
    </li>
  </ul>
  
  <h2>商品列表</h2>
  <div style="margin-bottom: 16px; max-width: 400px;">
    <el-input
      v-model="searchName"
      placeholder="输入商品名称搜索"
      clearable
      @input="handleSearch"
      @clear="handleSearch"
      style="width: 100%;"
    >
      <template #append>
        <el-button @click="handleSearch" type="primary">搜索</el-button>
      </template>
    </el-input>
  </div>
  <div v-if="productLoading">商品加载中...</div>
  <div v-else-if="productError">商品加载失败: {{ productError }}</div>
  <div v-else style="max-width: 900px; overflow-x: auto; margin: 0 auto 16px auto; ">
    <el-table :data="filteredProducts" style="min-width: 700px; width: 100%;">
      <el-table-column prop="name" label="名称" width="160" />
      <el-table-column prop="category" label="类别" width="120" />
      <el-table-column prop="price" label="价格" width="100">
        <template #default="{ row }">￥{{ row.price }}</template>
      </el-table-column>
      <el-table-column prop="stock" label="库存" width="80" />
      <el-table-column prop="description" label="描述" />
      <el-table-column label="数量" width="120">
        <template #default="{ row }">
          <div style="display: flex; justify-content: center; align-items: center; min-width: 100px;">
            <el-input-number
              v-model="quantities[products.findIndex(p => p.id === row.id)]"
              :min="0"
              :max="row.stock"
              @change="updateTotal"
              size="small"
              style="width: 90px;"
            />
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="image_url" label="图片" width="100">
        <template #default="{ row }">
          <el-image
            v-if="row.image_url"
            :src="row.image_url"
            :preview-src-list="[row.image_url]"
            style="width:60px;height:60px;object-fit:cover;border-radius:6px;cursor:pointer;"
            fit="cover"
            preview-teleported
          />
        </template>
      </el-table-column>
      <el-table-column prop="is_active" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'info'">
            {{ row.is_active ? '上架' : '下架' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100">
        <template #default="{ row }">
          <el-button
            size="small"
            :type="row.is_active ? 'danger' : 'success'"
            :loading="statusLoading[row.id]"
            @click="toggleProductStatus(row)"
          >
            {{ row.is_active ? '下架' : '上架' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
  <div style="margin: 12px 0;">
    <strong>总金额：</strong>{{ total }} 元
  </div>
  <el-button type="primary" @click="buy">购买</el-button>
  <el-button type="primary" @click="openAddDialog" >新增商品</el-button>
  <el-dialog v-model="showAddDialog" title="新增商品" width="400px">
    <el-form :model="addForm" label-width="80px">
      <el-form-item label="名称">
        <el-input v-model="addForm.name" />
      </el-form-item>
      <el-form-item label="类别">
        <el-select v-model="addForm.category" placeholder="请选择类别">
          <el-option v-for="item in categoryOptions" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="价格">
        <el-input-number v-model="addForm.price" :min="0" />
      </el-form-item>
      <el-form-item label="库存">
        <el-input-number v-model="addForm.stock" :min="0" />
      </el-form-item>
      <el-form-item label="描述">
        <el-input v-model="addForm.description" type="textarea" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="showAddDialog = false">取消</el-button>
      <el-button type="primary" :loading="addLoading" @click="handleAddProduct">确定</el-button>
    </template>
  </el-dialog>

  <HelloWorld msg="Vite + Vue" />
</template>

<style scoped>

</style>
