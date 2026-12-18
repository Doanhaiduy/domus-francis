import { foldVi } from "@/lib/geo";

/**
 * Ánh xạ Tên Thánh phổ biến tại Việt Nam → ngày kính (MM-DD) theo Lịch Phụng Vụ.
 * Lưu ý: một số tên (Giuse, Phanxicô, Gioan…) có thể trùng nhiều thánh; dùng ngày lễ chính phổ biến nhất.
 */
const FEAST_MAP: Record<string, { mmdd: string; label: string }> = {
  "ambrosio": { mmdd: "12-07", label: "Thánh Ambrôsiô" },
  "anre": { mmdd: "11-30", label: "Thánh Anrê Tông Đồ" },
  "anre dung lac": { mmdd: "11-24", label: "Thánh Anrê Dũng Lạc & Các Thánh Tử Đạo VN" },
  "anre phu yen": { mmdd: "07-26", label: "Chân Phước Anrê Phú Yên" },
  "anphongso": { mmdd: "08-01", label: "Thánh Anphongsô" },
  "anton": { mmdd: "06-13", label: "Thánh Antôn Pađua" },
  "anton padua": { mmdd: "06-13", label: "Thánh Antôn Pađua" },
  "athanasio": { mmdd: "05-02", label: "Thánh Athanasiô" },
  "augustino": { mmdd: "08-28", label: "Thánh Augustinô" },
  "barnaba": { mmdd: "06-11", label: "Thánh Barnaba Tông Đồ" },
  "batolomeo": { mmdd: "08-24", label: "Thánh Batôlômêô Tông Đồ" },
  "basilio": { mmdd: "01-02", label: "Thánh Basiliô Cả" },
  "benedicto": { mmdd: "07-11", label: "Thánh Bênêđictô" },
  "benado": { mmdd: "08-20", label: "Thánh Bênađô" },
  "bonaventura": { mmdd: "07-15", label: "Thánh Bônaventura" },
  "carolo": { mmdd: "11-04", label: "Thánh Carôlô Borrômêô" },
  "carolo borromeo": { mmdd: "11-04", label: "Thánh Carôlô Borrômêô" },
  "clemente": { mmdd: "11-23", label: "Thánh Clêmentê I" },
  "daminh": { mmdd: "08-08", label: "Thánh Đaminh" },
  "daminh savio": { mmdd: "05-06", label: "Thánh Đaminh Saviô" },
  "davit": { mmdd: "12-29", label: "Vua Đavít" },
  "elia": { mmdd: "07-20", label: "Ngôn sứ Êlia" },
  "emmanuen": { mmdd: "12-25", label: "Chúa Emmanuen" },
  "gabrien": { mmdd: "09-29", label: "Tổng Lãnh Thiên Thần Gabrien" },
  "giacobe": { mmdd: "07-25", label: "Thánh Giacôbê Tông Đồ" },
  "gioakim": { mmdd: "07-26", label: "Thánh Gioakim" },
  "gioan": { mmdd: "12-27", label: "Thánh Gioan Tông Đồ" },
  "gioan baotixita": { mmdd: "06-24", label: "Sinh Nhật Thánh Gioan Baotixita" },
  "gioan bosco": { mmdd: "01-31", label: "Thánh Gioan Bosco" },
  "gioan kim khau": { mmdd: "09-13", label: "Thánh Gioan Kim Khẩu" },
  "gioan maria vianney": { mmdd: "08-04", label: "Thánh Gioan Maria Vianney" },
  "gioan phaolo ii": { mmdd: "10-22", label: "Thánh Giáo Hoàng Gioan Phaolô II" },
  "gioan thanh gia": { mmdd: "12-14", label: "Thánh Gioan Thánh Giá" },
  "gieronimo": { mmdd: "09-30", label: "Thánh Giêrônimô" },
  "giorgio": { mmdd: "04-23", label: "Thánh Giorgiô" },
  "giuda tadeo": { mmdd: "10-28", label: "Thánh Giuđa Tađêô Tông Đồ" },
  "giuse": { mmdd: "03-19", label: "Thánh Giuse Bạn Trăm Năm Đức Maria" },
  "giuse cupertino": { mmdd: "09-18", label: "Thánh Giuse Cupertinô" },
  "giustino": { mmdd: "06-01", label: "Thánh Giustinô" },
  "gregorio": { mmdd: "09-03", label: "Thánh Grêgôriô Cả" },
  "inhaxio": { mmdd: "07-31", label: "Thánh Inhaxiô Loyola" },
  "inhaxio loyola": { mmdd: "07-31", label: "Thánh Inhaxiô Loyola" },
  "isidoro": { mmdd: "04-04", label: "Thánh Isidôrô" },
  "lazaro": { mmdd: "07-29", label: "Thánh Lazarô" },
  "leo": { mmdd: "11-10", label: "Thánh Lêô Cả" },
  "lorenso": { mmdd: "08-10", label: "Thánh Lôrensô" },
  "luca": { mmdd: "10-18", label: "Thánh Luca Thánh Sử" },
  "luy gonzaga": { mmdd: "06-21", label: "Thánh Luy Gonzaga" },
  "macco": { mmdd: "04-25", label: "Thánh Máccô Thánh Sử" },
  "martino": { mmdd: "11-03", label: "Thánh Martinô Porres" },
  "mattheu": { mmdd: "09-21", label: "Thánh Mátthêu Tông Đồ" },
  "matthia": { mmdd: "05-14", label: "Thánh Mátthia Tông Đồ" },
  "maximiliano kolbe": { mmdd: "08-14", label: "Thánh Maximilianô Kolbê" },
  "micae": { mmdd: "09-29", label: "Tổng Lãnh Thiên Thần Micae" },
  "nicola": { mmdd: "12-06", label: "Thánh Nicôla" },
  "patricio": { mmdd: "03-17", label: "Thánh Patriciô" },
  "phaolo": { mmdd: "06-29", label: "Thánh Phêrô & Thánh Phaolô Tông Đồ" },
  "phanxico": { mmdd: "10-04", label: "Thánh Phanxicô Assisi" },
  "phanxico assisi": { mmdd: "10-04", label: "Thánh Phanxicô Assisi" },
  "phanxico salesio": { mmdd: "01-24", label: "Thánh Phanxicô Salêsiô" },
  "phanxico xavie": { mmdd: "12-03", label: "Thánh Phanxicô Xaviê" },
  "phero": { mmdd: "06-29", label: "Thánh Phêrô Tông Đồ" },
  "philipphe": { mmdd: "05-03", label: "Thánh Philípphê Tông Đồ" },
  "pio": { mmdd: "09-23", label: "Thánh Cha Piô Năm Dấu" },
  "raphaen": { mmdd: "09-29", label: "Tổng Lãnh Thiên Thần Raphaen" },
  "simon": { mmdd: "10-28", label: "Thánh Simon Tông Đồ" },
  "stephano": { mmdd: "12-26", label: "Thánh Têphanô Tử Đạo" },
  "tephano": { mmdd: "12-26", label: "Thánh Têphanô Tử Đạo" },
  "toma": { mmdd: "07-03", label: "Thánh Tôma Tông Đồ" },
  "toma aquino": { mmdd: "01-28", label: "Thánh Tôma Aquinô" },
  "toma thien": { mmdd: "09-21", label: "Thánh Tôma Trần Văn Thiện" },
  "vinhson": { mmdd: "09-27", label: "Thánh Vinhsơn Phaolô" },
  "maria": { mmdd: "08-15", label: "Đức Maria Hồn Xác Lên Trời" },
  "teresa": { mmdd: "10-01", label: "Thánh Têrêsa Hài Đồng Giêsu" },
  "anna": { mmdd: "07-26", label: "Thánh Anna" },
  "cecelia": { mmdd: "11-22", label: "Thánh Cêcilia" },
  "cecilia": { mmdd: "11-22", label: "Thánh Cêcilia" },
  "clara": { mmdd: "08-11", label: "Thánh Clara Assisi" },
  "elisabet": { mmdd: "11-17", label: "Thánh Êlisabét Hunggari" },
  "lucia": { mmdd: "12-13", label: "Thánh Lucia" },
  "monica": { mmdd: "08-27", label: "Thánh Mônica" },
  "rosa": { mmdd: "08-23", label: "Thánh Rôsa Lima" },
};

export function feastMmddForHolyName(holyName: string | null | undefined): { mmdd: string; label: string } | null {
  if (!holyName) return null;
  const cleaned = foldVi(holyName)
    .replace(/^(thanh|cha|duc me|chan phuoc)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  if (FEAST_MAP[cleaned]) return FEAST_MAP[cleaned];
  // Khớp theo tiền tố dài nhất nếu người dùng ghi thêm (VD: "Giuse Maria" → "giuse")
  for (const [k, v] of Object.entries(FEAST_MAP)) {
    if (cleaned.startsWith(k + " ") || cleaned === k) return v;
  }
  return null;
}
