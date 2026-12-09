const axios = require('axios');

async function test() {
    try {
        const res = await axios.post('http://localhost:5000/api/v1/auth/export-users', {
            userIds: []
        }, {
            headers: {
                // I need a token if there is one. 
            }
        });
        console.log("Success with empty userIds:", res.status);
    } catch (e) {
        console.log("Error empty userIds:", e.response ? e.response.data : e.message);
    }
}
test();
