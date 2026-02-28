const cron = require('node-cron');
const admin = require('firebase-admin');
const { Solar, Lunar } = require('lunar-javascript');

 // 1. KHỞI TẠO FIREBASE ADMIN SDK
 //Bạn cần tải file serviceAccountKey.json từ Firebase Console (Project settings -> Service accounts -> Generate new private key)
 const serviceAccount = require('./serviceAccountKey.json');
 admin.initializeApp({
   credential: admin.credential.cert(serviceAccount)
 });

// (Giả lập khởi tạo cho code không bị lỗi khi chưa có file key)
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

// 2. THIẾT LẬP CRONJOB (Chạy vào 08:00 sáng mỗi ngày)
cron.schedule('0 8 * * *', async () => {
  console.log('Bắt đầu chạy Cronjob kiểm tra sự kiện gia phả...');
  
  try {
    // --- BƯỚC A: XÁC ĐỊNH "NGÀY MỤC TIÊU" (Hôm nay + 2 ngày) ---
    const today = new Date();
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + 2);

    // Lấy ngày/tháng Dương lịch của 2 ngày tới
    const targetSolarMonth = targetDate.getMonth() + 1;
    const targetSolarDay = targetDate.getDate();

    // Chuyển đổi ngày Dương lịch đó sang Âm lịch
    const targetSolarObj = Solar.fromYmd(targetDate.getFullYear(), targetSolarMonth, targetSolarDay);
    const targetLunarObj = targetSolarObj.getLunar();
    const targetLunarMonth = Math.abs(targetLunarObj.getMonth()); // Math.abs để xử lý tháng nhuận (trả về số âm)
    const targetLunarDay = targetLunarObj.getDay();

    console.log(`Ngày mục tiêu (Dương): ${targetSolarDay}/${targetSolarMonth} | (Âm): ${targetLunarDay}/${targetLunarMonth}`);

    // --- BƯỚC B: QUÉT DANH SÁCH THÀNH VIÊN ---
    const membersSnapshot = await db.collection('members').get();
    const notificationsToSend = [];

    membersSnapshot.forEach(doc => {
      const member = doc.data();

      // 1. Kiểm tra Sinh nhật (Dương lịch) - Dành cho người còn sống
      if (member.status === 'alive' && member.dateOfBirth) {
        const [bYear, bMonth, bDay] = member.dateOfBirth.split('-');
        if (parseInt(bMonth) === targetSolarMonth && parseInt(bDay) === targetSolarDay) {
          notificationsToSend.push({
            title: 'Sắp đến sinh nhật! 🎂',
            body: `Chỉ còn 2 ngày nữa là đến sinh nhật của ${member.fullName}.`
          });
        }
      }

      // 2. Kiểm tra Ngày giỗ (Âm lịch) - Dành cho người đã mất
      if (member.status === 'deceased' && member.dateOfDeath) {
        const [dYear, dMonth, dDay] = member.dateOfDeath.split('-');
        // So sánh ngày/tháng Âm lịch của thành viên với ngày/tháng Âm lịch của 2 ngày tới
        if (parseInt(dMonth) === targetLunarMonth && parseInt(dDay) === targetLunarDay) {
          notificationsToSend.push({
            title: 'Sắp đến ngày giỗ 🙏',
            body: `Chỉ còn 2 ngày nữa là đến ngày giỗ của ${member.fullName} (${dDay}/${dMonth} Âm lịch).`
          });
        }
      }
    });

    // --- BƯỚC C: GỬI PUSH NOTIFICATION ---
    if (notificationsToSend.length > 0) {
      // Lấy danh sách FCM Tokens từ collection 'user_tokens' (nơi bạn lưu token ở bước trước)
      const tokensSnapshot = await db.collection('user_tokens').get();
      const tokens = [];
      tokensSnapshot.forEach(doc => {
        if (doc.data().token) tokens.push(doc.data().token);
      });

      if (tokens.length > 0) {
        for (const notification of notificationsToSend) {
          const message = {
            notification: {
              title: notification.title,
              body: notification.body,
            },
            tokens: tokens, // Gửi Multicast tới tất cả các thiết bị
          };

          // Bắn thông báo qua Firebase Admin
          const response = await admin.messaging().sendEachForMulticast(message);
          console.log(`Đã gửi: "${notification.title}" - Thành công: ${response.successCount}, Thất bại: ${response.failureCount}`);
        }
      } else {
        console.log('Có sự kiện nhưng không tìm thấy FCM Token nào trong database để gửi.');
      }
    } else {
      console.log('Không có sự kiện nào diễn ra vào 2 ngày tới.');
    }

  } catch (error) {
    console.error('Lỗi khi chạy Cronjob:', error);
  }
}, {
  scheduled: true,
  timezone: "Asia/Ho_Chi_Minh" // Đảm bảo chạy đúng 8h sáng giờ Việt Nam
});

console.log('Cronjob Backend đã khởi động. Chờ đến 08:00 sáng mỗi ngày...');
