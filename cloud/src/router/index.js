import { createRouter, createWebHistory } from 'vue-router'

import Home from '../pages/Home.vue';
import OrderPage from '../pages/OrderPage.vue';
import ShopPage from '../pages/Shop.vue';
import ShopDetail from '../pages/ShopDetail.vue';
import Address from '../pages/Address.vue';
import Cart from '../pages/Cart.vue';
import Coupon from '../pages/Coupon.vue';
import PaySettle from '../pages/PaySettle.vue';
import Login from '../pages/Login.vue';
import Register from '../pages/Register.vue';
const routes = [
  { path: '/', component: Home },
  { path: '/orders', component: OrderPage },
  { path: '/shop', component: ShopPage },
  { path: '/shop/:id', component: ShopDetail },
  { path: '/address', component: Address },
  { path: '/cart', component: Cart },
  { path: '/coupon', component: Coupon },
  { path: '/pay-settle', component: PaySettle },
  { path: '/login', component: Login },
  { path: '/register', component: Register },
];

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router