<template>
  <div class="login-page">
    <h2>用户登录</h2>
    <el-form :model="form" class="login-form" @submit.prevent="handleLogin">
      <el-form-item label="用户名">
        <el-input v-model="form.username" autocomplete="username" />
      </el-form-item>
      <el-form-item label="密码">
        <el-input v-model="form.password" type="password" autocomplete="current-password" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="handleLogin" :loading="loading">登录</el-button>
      </el-form-item>
      <div v-if="error" style="color:red;">{{ error }}</div>
    </el-form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import axios from 'axios';
import { useRouter } from 'vue-router';

const form = ref({ username: '', password: '' });
const loading = ref(false);
const error = ref('');
const router = useRouter();

async function handleLogin() {
  error.value = '';
  loading.value = true;
  try {
    const res = await axios.post('http://localhost:3000/login', form.value, { withCredentials: true });
    if (res.data && res.data.success) {
      alert('登录成功！');
      // 登录成功后跳转首页或其他页面
      router.push('/');
    } else {
      error.value = res.data.error || '登录失败';
    }
  } catch (e) {
    error.value = e.message || '登录异常';
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  max-width: 400px;
  margin: 80px auto;
  padding: 32px 24px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.08);
}
.login-form {
  margin-top: 24px;
}
</style>
