const app = require('./src/app');

const PORT = Number(process.env.PORT || 8075);
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
    console.log(`Procurement Backend Server running on http://${HOST}:${PORT}`);
});