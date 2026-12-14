// metro.config.js  — đặt ở THƯ MỤC GỐC của dự án, ngang hàng package.json
//
// Mặc định Metro gom hết mọi module vào một gói rồi mới chạy. inlineRequires
// đổi thành nạp khi nào gọi tới, nên màn đầu tiên hiện nhanh hơn hẳn —
// đây là thứ ăn nhiều thời gian nhất khi dự án có @expo/vector-icons.

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.transformer = {
    ...config.transformer,
    getTransformOptions: async () => ({
        transform: {
            experimentalImportSupport: false,
            // Nạp module khi được gọi, không nạp hết lúc khởi động
            inlineRequires: true,
        },
    }),
};

module.exports = config;