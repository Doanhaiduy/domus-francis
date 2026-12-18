import { GATE_ELEVATION, LOT, MAIN_GATE, Y_F1, Y_F2, sx, sz } from "./layout";

export interface GuidedTourStop {
  id: string;
  title: string;
  subtitle: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
  durationSec: number;
  overviewLayer?: "cut" | "all" | "f1";
}

export function getGuidedTourStops(houseName: string, showGrotto: boolean): GuidedTourStop[] {
  return [
    {
      id: "gate",
      title: `Cổng chính & Dốc vào ${houseName}`,
      subtitle:
        "Từ mặt đường qua cổng kéo lưới sắt B40, bước xuống con dốc lát gạch con sâu dẫn thẳng vào khuôn viên xanh mát của Lưu xá.",
      pos: [MAIN_GATE.centerX + 0.5, GATE_ELEVATION + 2.2, LOT.maxZ + 2.2],
      lookAt: [sx(255), 1.8, sz(265)],
      durationSec: 5.5,
    },
    {
      id: "front_yard",
      title: showGrotto ? "Sân trước, Cây xoài & Hang đá Đức Mẹ" : "Sân trước, Cây xoài cổ thụ & Mái hiên",
      subtitle: showGrotto
        ? "Khoảng sân chung rợp bóng cây xoài cổ thụ, có Hang đá Giáng sinh nổi bật trước cửa chính cùng hai chú chó canh giữ sân."
        : "Khoảng sân chung rợp bóng cây xoài cổ thụ, bộ bàn đá hiên trước và khu vườn cây cau xanh mát quanh lối vào.",
      pos: [sx(298), 2.35, sz(336)],
      lookAt: [sx(242), 1.35, sz(256)],
      durationSec: 6.0,
    },
    {
      id: "garage_left",
      title: "Giếng nước, Nhà để xe & Sân bên trái",
      subtitle:
        "Khu vực dựng xe máy đi học của anh em sinh viên, phía trước là nắp giếng tròn và lối đi bên trái ngăn cách bằng hàng rào lưới B40.",
      pos: [sx(144), 2.1, sz(308)],
      lookAt: [sx(130), 1.15, sz(195)],
      durationSec: 5.5,
    },
    {
      id: "sanh1",
      title: "Sảnh chung Tầng 1 & Bảng đọc kinh",
      subtitle:
        "Không gian đọc kinh tối, sinh hoạt chung, treo bảng phân công trực tuần và bảng mã QR nội bộ giúp anh em nhắc nhau giữ nếp sống kỷ luật.",
      pos: [sx(248), Y_F1 + 1.85, sz(238)],
      lookAt: [sx(305), Y_F1 + 1.4, sz(199)],
      durationSec: 6.5,
    },
    {
      id: "rooms_t1",
      title: "Các phòng ở sinh viên Tầng 1 (P.1 – P.3)",
      subtitle:
        "Mỗi phòng đều bố trí giường ngủ, bàn học cạnh cửa sổ đón gió tự nhiên và khu vệ sinh gọn gàng phục vụ học tập và nghỉ ngơi.",
      pos: [sx(292), Y_F1 + 1.85, sz(186)],
      lookAt: [sx(298), Y_F1 + 1.0, sz(112)],
      durationSec: 5.5,
    },
    {
      id: "sanh2",
      title: "Sảnh nguyện Tầng 2 (Nhà nguyện chung)",
      subtitle:
        "Lên cầu thang 2 khúc chữ L tới Sảnh nguyện yên tĩnh trên Tầng 2 — nơi anh em cầu nguyện, hồi tâm và học nhóm bên bàn gỗ dài.",
      pos: [sx(218), Y_F2 + 1.85, sz(214)],
      lookAt: [sx(356), Y_F2 + 1.35, sz(184)],
      durationSec: 6.5,
    },
    {
      id: "overview",
      title: "Toàn cảnh hai tầng Lưu xá Phanxicô",
      subtitle:
        "Góc nhìn cắt mái giúp quan sát trọn vẹn bố cục Phòng 1–5, nhà xe, khu vệ sinh và khuôn viên sân vườn thoáng đãng.",
      pos: [12.5, 16.5, 18.5],
      lookAt: [0, 1.5, 0],
      durationSec: 6.5,
      overviewLayer: "cut",
    },
  ];
}
