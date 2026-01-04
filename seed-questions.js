const axios = require('axios');

const seedQuestions = async () => {
  try {
    const res = await axios.post('http://localhost:5000/api/assessment/seed');
    console.log('Seed Success:', res.data);
  } catch (err) {
    console.error('Seed Failed:', err.response ? err.response.data : err.message);
  }
};

seedQuestions();
