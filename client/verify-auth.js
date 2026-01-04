import axios from 'axios';

const API_URL = 'http://localhost:5000/api/auth';

async function verifyAuth() {
  console.log('--- Starting Auth Verification ---');

  // 1. Register (or Login if user exists)
  const testUser = {
    name: 'Auth Tester',
    email: `tester_${Date.now()}@example.com`,
    password: 'password123',
    role: 'candidate'
  };

  let token = null;

  try {
    console.log(`1. Attempting Registration for ${testUser.email}...`);
    const regRes = await axios.post(`${API_URL}/register`, testUser);
    console.log('✅ Registration Successful');
    token = regRes.data.token;
  } catch (err) {
    console.error('❌ Registration Failed:', err.response ? err.response.data : err.message);
    return;
  }

  if (!token) {
    console.error('❌ No token received from registration');
    return;
  }
  console.log('✅ Token received:', token.substring(0, 20) + '...');

  // 2. Login (Verify Login Endpoint separately)
  try {
    console.log('2. Attempting Login...');
    const loginRes = await axios.post(`${API_URL}/login`, {
      email: testUser.email,
      password: testUser.password
    });
    console.log('✅ Login Successful');
    if (loginRes.data.token !== token) {
      console.log('ℹ️  Login returned a new token (expected)');
      token = loginRes.data.token;
    }
  } catch (err) {
    console.error('❌ Login Failed:', err.response ? err.response.data : err.message);
    return;
  }

  // 3. Verify /me Endpoint
  try {
    console.log('3. Verifying /me endpoint with token...');
    const meRes = await axios.get(`${API_URL}/me`, {
      headers: { 'x-auth-token': token }
    });
    console.log('✅ /me Request Successful');
    console.log('   User:', meRes.data.email, 'Role:', meRes.data.role);
    
    if (meRes.data.email === testUser.email) {
      console.log('✅ User data matches');
    } else {
      console.error('❌ User data mismatch');
    }
  } catch (err) {
    console.error('❌ /me Request Failed:', err.response ? err.response.data : err.message);
  }
  
  console.log('--- Verification Complete ---');
}

verifyAuth();
