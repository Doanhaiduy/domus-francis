import type { QuizCategory } from "./types/community-fun";

export interface SampleQuizTemplate {
  key: string;
  title: string;
  category: QuizCategory;
  description: string;
  questions: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export const SAMPLE_QUIZ_TEMPLATES: SampleQuizTemplate[] = [
  {
    key: "franciscan",
    title: "Thánh Phanxicô Assisi & Đời sống Nhà Chung",
    category: "saint",
    description: "5 câu hỏi nhanh ôn lại tinh thần Thánh Bổn mạng Phanxicô Assisi và sinh hoạt lưu xá.",
    questions: [
      {
        question: "Ngày lễ kính Thánh Phanxicô Assisi trong năm phụng vụ là ngày nào?",
        options: ["04 tháng 10", "13 tháng 06", "19 tháng 03", "24 tháng 11"],
        correctIndex: 0,
        explanation: "Giáo Hội mừng lễ kính Thánh Phanxicô Assisi hằng năm vào ngày 04/10.",
      },
      {
        question: "Khẩu hiệu nổi tiếng gắn với linh đạo Phanxicô 'Pax et Bonum' có nghĩa là gì?",
        options: ["Phục vụ trong niềm vui", "Bình an và Thiện hảo", "Xin vâng và Tín thác", "Hiệp nhất và Yêu thương"],
        correctIndex: 1,
        explanation: "'Pax et Bonum' (Bình an và Thiện hảo) là lời chào truyền thống của anh em Phanxicô.",
      },
      {
        question: "Bài ca nổi tiếng do Thánh Phanxicô Assisi sáng tác ca ngợi Thiên Chúa qua thiên nhiên là gì?",
        options: ["Bài Ca Tạo Vật (Anh Mặt Trời)", "Bài Ca Magnificat", "Kinh Te Deum", "Kinh Vực Sâu"],
        correctIndex: 0,
        explanation: "Bài Ca Tạo Vật (Canticle of the Sun) gọi mặt trời, mặt trăng, nước, lửa là anh em chị em.",
      },
      {
        question: "Theo truyền thống, Thánh Phanxicô Assisi là người đầu tiên dựng biểu tượng nào vào đêm Giáng Sinh năm 1223?",
        options: ["Cây thông Noel", "Hang đá Bêlem sống tại Greccio", "Vòng hoa Mùa Vọng", "Ngôi sao 5 cánh"],
        correctIndex: 1,
        explanation: "Đêm Giáng Sinh 1223 tại Greccio, Thánh Phanxicô đã dựng hang đá sống đầu tiên.",
      },
      {
        question: "Khi ở Lưu Xá, giờ giới nghiêm đóng cổng buổi tối là lúc mấy giờ?",
        options: ["21:30", "22:00", "23:00", "23:30"],
        correctIndex: 1,
        explanation: "Theo Luật nhà, giờ cổng mở từ 4:30 đến 22:00 (về muộn cần gửi đơn xin phép và báo người để cửa).",
      },
    ],
  },
  {
    key: "bible_weekend",
    title: "Đố vui Kinh Thánh & Phụng vụ cuối tuần",
    category: "bible",
    description: "6 câu hỏi trắc nghiệm nhẹ nhàng về Tin Mừng và Năm Phụng Vụ.",
    questions: [
      {
        question: "Trong Tám Mối Phúc Thật (Mt 5,3-12), mối phúc đầu tiên dành cho ai?",
        options: ["Những ai hiền lành", "Những ai có tâm hồn nghèo khó", "Những ai xây dựng hòa bình", "Những ai có lòng thương xót"],
        correctIndex: 1,
        explanation: "Phúc thay ai có tâm hồn nghèo khó, vì Nước Trời là của họ (Mt 5,3).",
      },
      {
        question: "Màu áo lễ hồng được Giáo Hội dùng vào hai Chúa Nhật nào trong năm?",
        options: ["Lễ Lá & Phục Sinh", "Mùa Vọng III (Gaudete) & Mùa Chay IV (Laetare)", "Hiện Xuống & Chúa Ba Ngôi", "Giáng Sinh & Hiển Linh"],
        correctIndex: 1,
        explanation: "Chúa Nhật III Mùa Vọng (Gaudete) và Chúa Nhật IV Mùa Chay (Laetare) mang ý nghĩa vui mừng vì ngày lễ lớn đã gần.",
      },
      {
        question: "Phép lạ đầu tiên Chúa Giêsu thực hiện được ghi lại trong Tin Mừng Gioan xảy ra ở đâu?",
        options: ["Tiệc cưới Cana", "Hồ Tibêria", "Thành Giêricô", "Làng Bêtania"],
        correctIndex: 0,
        explanation: "Tại tiệc cưới Cana, Chúa Giêsu hóa nước thành rượu ngon (Ga 2,1-11).",
      },
      {
        question: "Thánh sử nào đồng thời là tác giả của sách Công vụ Tông đồ?",
        options: ["Thánh Mátthêu", "Thánh Máccô", "Thánh Luca", "Thánh Gioan"],
        correctIndex: 2,
        explanation: "Thánh Luca viết cả Tin Mừng thứ ba và sách Công vụ Tông đồ.",
      },
      {
        question: "Tại Việt Nam, ngày lễ trọng kính Các Thánh Tử Đạo Việt Nam là ngày nào?",
        options: ["24 tháng 11", "01 tháng 11", "19 tháng 06", "26 tháng 07"],
        correctIndex: 0,
        explanation: "Ngày 24/11 hằng năm là lễ trọng kính Thánh Anrê Dũng Lạc và Các Thánh Tử Đạo Việt Nam.",
      },
      {
        question: "Thứ Năm hàng tuần trong Chuỗi Mân Côi thường suy niệm Mầu Nhiệm nào?",
        options: ["Năm Sự Vui", "Năm Sự Sáng", "Năm Sự Thương", "Năm Sự Mừng"],
        correctIndex: 1,
        explanation: "Thứ Năm suy niệm Năm Sự Sáng (do Thánh Giáo Hoàng Gioan Phaolô II bổ sung năm 2002).",
      },
    ],
  },
];
