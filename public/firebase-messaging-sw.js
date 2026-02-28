importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// ⚠️ THAY THẾ ĐOẠN NÀY BẰNG FIREBASE CONFIG CỦA BẠN
const firebaseConfig = {
  apiKey: "AIzaSyA7TIr4siw6hBEu1qE1cLTTMKl0pj11U74",
  authDomain: "gia-pha-7abe7.firebaseapp.com",
  projectId: "gia-pha-7abe7",
  storageBucket: "gia-pha-7abe7.firebasestorage.app",
  messagingSenderId: "139701003234",
  appId: "1:139701003234:web:349350d165c2b4ea238fbb"
};

// Khởi tạo Firebase trong Service Worker
firebase.initializeApp(firebaseConfig);

// Khởi tạo Firebase Messaging
const messaging = firebase.messaging();

// Lắng nghe và xử lý thông báo khi ứng dụng đang chạy ngầm (background) hoặc đã đóng
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Nhận được thông báo chạy ngầm: ', payload);
  
  // Trích xuất tiêu đề và nội dung từ payload
  const notificationTitle = payload.notification?.title || 'Thông báo từ Gia Phả';
  const notificationOptions = {
    body: payload.notification?.body || 'Bạn có một thông báo mới.',
    icon: '/icon-192x192.png', // Đường dẫn tới icon PWA của bạn (thay đổi cho phù hợp)
    badge: '/icon-192x192.png', // Icon nhỏ hiển thị trên thanh trạng thái (Android)
    data: payload.data, // Dữ liệu đính kèm để xử lý khi người dùng click vào thông báo
    vibrate: [200, 100, 200] // Rung thiết bị
  };

  // Hiển thị thông báo lên màn hình thiết bị
  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Xử lý sự kiện khi người dùng click vào thông báo
self.addEventListener('notificationclick', (event) => {
  event.notification.close(); // Đóng thông báo

  // Mở lại ứng dụng hoặc điều hướng tới một URL cụ thể
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Nếu ứng dụng đang mở ở một tab nào đó, focus vào tab đó
      for (const client of clientList) {
        if (client.url === '/' && 'focus' in client) {
          return client.focus();
        }
      }
      // Nếu ứng dụng đang đóng, mở một cửa sổ mới
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
