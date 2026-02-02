<template>
  <div class="register-container">
    <h2>注册</h2>
    <form @submit.prevent="handleRegister">
      <div>
        <label for="username">用户名：</label>
        <input v-model="username" id="username" required />
      </div>
      <div>
        <label for="password">密码：</label>
        <input v-model="password" id="password" type="password" required />
      </div>
      <button type="submit">注册</button>
      <div v-if="error" class="error">{{ error }}</div>
    </form>
  </div>
</template>

<script>
import axios from 'axios';
export default {
  name: 'Register',
  data() {
    return {
      username: '',
      password: '',
      error: ''
    };
  },
  methods: {
    async handleRegister() {
      this.error = '';
      try {
        const res = await axios.post('http://localhost:3000/register', {
          username: this.username,
          password: this.password
        }, { withCredentials: true });
        if (res.data.success) {
          this.$router.push('/');
        } else {
          this.error = res.data.message || '注册失败';
        }
      } catch (e) {
        this.error = '注册请求失败';
      }
    }
  }
};
</script>

<style scoped>
.register-container {
  max-width: 400px;
  margin: 40px auto;
  padding: 24px;
  border: 1px solid #eee;
  border-radius: 8px;
  background: #fff;
}
.error {
  color: red;
  margin-top: 10px;
}
</style>
