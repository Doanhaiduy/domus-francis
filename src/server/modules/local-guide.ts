import "server-only";
import { z } from "zod";
import { batch, type Tx } from "../db";
import { badRequest, notFound } from "../errors";
import { permissions } from "./community-shared";
import {
  PLACE_CATEGORIES,
  type LocalGuideDto,
  type LocalGuidePlaceDto,
  type MassScheduleDto,
  type PlaceCategory,
  type WifiEncryption,
  type WifiNetworkDto,
} from "@/lib/types/local-guide";

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

const MassSlotSchema = z.object({
  time: z.string().trim().regex(/^([01]?\d|2[0-3]):([0-5]\d)$/, "Giờ lễ phải có dạng HH:MM"),
  note: z.string().trim().max(60).optional(),
  vigil: z.boolean().optional(),
  lang: z.string().trim().max(12).optional(),
});

const SpecialMassSchema = z.object({
  title: z.string().trim().min(1).max(80),
  dateFrom: z.string().trim().regex(/^\d{2}-\d{2}$/).optional(),
  dateTo: z.string().trim().regex(/^\d{2}-\d{2}$/).optional(),
  entries: z.array(z.string().trim().min(1).max(160)).max(16),
});

export const MassScheduleSchema = z
  .object({
    weekday: z.array(MassSlotSchema).max(12).default([]),
    saturday: z.array(MassSlotSchema).max(12).default([]),
    sunday: z.array(MassSlotSchema).max(16).default([]),
    specials: z.array(SpecialMassSchema).max(12).optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .nullable()
  .optional()
  .transform((v) => (v && (v.weekday.length > 0 || v.saturday.length > 0 || v.sunday.length > 0 || (v.specials && v.specials.length > 0) || v.notes) ? v : null));

export const WifiInputSchema = z.object({
  label: z.string().trim().min(2, "Tên hiển thị tối thiểu 2 ký tự.").max(80),
  floorLabel: optText(40),
  ssid: z.string().trim().min(1, "Tên mạng (SSID) không được trống.").max(64),
  password: optText(128),
  encryption: z.enum(["WPA", "WEP", "nopass"]).default("WPA"),
  note: optText(300),
  sortOrder: z.number().int().min(-100).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const PlaceInputSchema = z.object({
  category: z.enum(PLACE_CATEGORIES),
  name: z.string().trim().min(2, "Tên địa điểm tối thiểu 2 ký tự.").max(120),
  address: optText(250),
  distanceNote: optText(80),
  hoursNote: optText(260),
  priceNote: optText(100),
  mapsUrl: optText(500).refine((v) => !v || /^https?:\/\//i.test(v), "Liên kết bản đồ phải bắt đầu bằng http:// hoặc https://"),
  tips: optText(500),
  phone: optText(40),
  lat: z.number().min(-90).max(90).nullable().optional().transform((v) => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(6)) : null)),
  lng: z.number().min(-180).max(180).nullable().optional().transform((v) => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(6)) : null)),
  massSchedule: MassScheduleSchema,
});

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getLocalGuide(tx: Tx): Promise<LocalGuideDto> {
  const [wifiR, placeR, voteR, perm, meR] = await batch(tx, [
    [
      `SELECT id, label, floor_label, ssid, password, encryption, note, sort_order, is_active
         FROM house_wifi_networks
        ORDER BY sort_order ASC, label ASC`,
    ],
    [
      `SELECT p.id, p.category, p.name, p.address, p.distance_note, p.hours_note, p.price_note, p.maps_url, p.tips,
              p.lat, p.lng, p.phone, p.mass_schedule, p.verified_at,
              p.helpful_count, p.created_by_member_id, p.created_at,
              COALESCE(m.display_name, m.full_name) AS creator_name,
              COALESCE(mv.display_name, mv.full_name) AS verifier_name
         FROM local_guide_places p
         LEFT JOIN members m ON m.id = p.created_by_member_id
         LEFT JOIN members mv ON mv.id = p.verified_by_member_id
        ORDER BY p.helpful_count DESC, (p.category = 'church') DESC, p.created_at ASC`,
    ],
    [`SELECT place_id FROM local_guide_votes WHERE member_id = app.current_member_id()`],
    [
      `SELECT code, app.has_permission(code) AS ok
         FROM unnest(ARRAY['setting.write', 'forum.moderate']) AS code`,
    ],
    [`SELECT app.current_member_id() AS id`],
  ]);

  const perms: Record<string, boolean> = {};
  for (const row of perm.rows as { code: string; ok: boolean }[]) perms[row.code] = !!row.ok;
  const canManageWifi = !!perms["setting.write"];
  const canModeratePlaces = !!perms["setting.write"] || !!perms["forum.moderate"];
  const meId = (meR.rows[0] as { id: string | null } | undefined)?.id ?? null;
  const myVotes = new Set((voteR.rows as { place_id: string }[]).map((v) => v.place_id));

  const wifis: WifiNetworkDto[] = (wifiR.rows as any[]).map((w) => ({
    id: w.id,
    label: w.label,
    floorLabel: w.floor_label,
    ssid: w.ssid,
    password: w.password,
    encryption: w.encryption as WifiEncryption,
    note: w.note,
    sortOrder: Number(w.sort_order) || 0,
    isActive: !!w.is_active,
  }));

  const places: LocalGuidePlaceDto[] = (placeR.rows as any[]).map((p) => ({
    id: p.id,
    category: p.category as PlaceCategory,
    name: p.name,
    address: p.address,
    distanceNote: p.distance_note,
    hoursNote: p.hours_note,
    priceNote: p.price_note,
    mapsUrl: p.maps_url,
    tips: p.tips,
    lat: p.lat != null ? Number(p.lat) : null,
    lng: p.lng != null ? Number(p.lng) : null,
    phone: p.phone ?? null,
    massSchedule: (p.mass_schedule as MassScheduleDto | null) ?? null,
    verifiedAt: p.verified_at ? new Date(p.verified_at).toISOString() : null,
    verifiedByName: p.verifier_name ?? null,
    helpfulCount: Number(p.helpful_count) || 0,
    votedByMe: myVotes.has(p.id),
    createdByMemberId: p.created_by_member_id,
    createdByName: p.creator_name,
    canEdit: canModeratePlaces || !!meId,
    canDelete: canModeratePlaces || (!!meId && p.created_by_member_id === meId),
    createdAt: new Date(p.created_at).toISOString(),
  }));

  return { wifis, places, canManageWifi, canModeratePlaces };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function createWifiNetwork(tx: Tx, input: z.infer<typeof WifiInputSchema>): Promise<{ id: string }> {
  const perm = await permissions(tx, ["setting.write"] as const);
  if (!perm["setting.write"]) throw badRequest("Chỉ người quản lý mới thêm được mạng Wi-Fi.");
  const r = await tx.query<{ id: string }>(
    `INSERT INTO house_wifi_networks (label, floor_label, ssid, password, encryption, note, sort_order, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      input.label,
      input.floorLabel,
      input.ssid,
      input.encryption === "nopass" ? null : input.password,
      input.encryption,
      input.note,
      input.sortOrder,
      input.isActive,
    ]
  );
  return { id: r.rows[0].id };
}

export async function updateWifiNetwork(tx: Tx, id: string, input: z.infer<typeof WifiInputSchema>): Promise<void> {
  const r = await tx.query(
    `UPDATE house_wifi_networks
        SET label = $2, floor_label = $3, ssid = $4, password = $5, encryption = $6, note = $7, sort_order = $8, is_active = $9
      WHERE id = $1`,
    [
      id,
      input.label,
      input.floorLabel,
      input.ssid,
      input.encryption === "nopass" ? null : input.password,
      input.encryption,
      input.note,
      input.sortOrder,
      input.isActive,
    ]
  );
  if (!r.rowCount) throw notFound("Không tìm thấy mạng Wi-Fi.");
}

export async function deleteWifiNetwork(tx: Tx, id: string): Promise<void> {
  const r = await tx.query(`DELETE FROM house_wifi_networks WHERE id = $1`, [id]);
  if (!r.rowCount) throw notFound("Không tìm thấy mạng Wi-Fi.");
}

export async function createLocalPlace(tx: Tx, input: z.infer<typeof PlaceInputSchema>): Promise<{ id: string }> {
  const r = await tx.query<{ id: string }>(
    `INSERT INTO local_guide_places (
       category, name, address, distance_note, hours_note, price_note, maps_url, tips,
       phone, lat, lng, mass_schedule, verified_at, verified_by_member_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, now(), app.current_member_id())
     RETURNING id`,
    [
      input.category,
      input.name,
      input.address,
      input.distanceNote,
      input.hoursNote,
      input.priceNote,
      input.mapsUrl,
      input.tips,
      input.phone,
      input.lat,
      input.lng,
      input.massSchedule ? JSON.stringify(input.massSchedule) : null,
    ]
  );
  return { id: r.rows[0].id };
}

export async function updateLocalPlace(tx: Tx, id: string, input: z.infer<typeof PlaceInputSchema>): Promise<void> {
  const r = await tx.query(
    `UPDATE local_guide_places
        SET category = $2,
            name = $3,
            address = $4,
            distance_note = $5,
            hours_note = $6,
            price_note = $7,
            maps_url = $8,
            tips = $9,
            phone = $10,
            lat = $11,
            lng = $12,
            mass_schedule = $13::jsonb
      WHERE id = $1`,
    [
      id,
      input.category,
      input.name,
      input.address,
      input.distanceNote,
      input.hoursNote,
      input.priceNote,
      input.mapsUrl,
      input.tips,
      input.phone,
      input.lat,
      input.lng,
      input.massSchedule ? JSON.stringify(input.massSchedule) : null,
    ]
  );
  if (!r.rowCount) throw notFound("Không tìm thấy địa điểm (hoặc bạn không có quyền sửa).");
}

export async function verifyLocalPlace(tx: Tx, id: string): Promise<{ verifiedAt: string; verifiedByName: string | null }> {
  const meR = await tx.query<{ id: string | null; name: string | null }>(
    `SELECT m.id, COALESCE(m.display_name, m.full_name) AS name
       FROM members m
      WHERE m.id = app.current_member_id()`
  );
  const me = meR.rows[0];
  if (!me?.id) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");
  const r = await tx.query<{ verified_at: Date }>(
    `UPDATE local_guide_places
        SET verified_at = now(), verified_by_member_id = $2
      WHERE id = $1
      RETURNING verified_at`,
    [id, me.id]
  );
  if (!r.rowCount) throw notFound("Không tìm thấy địa điểm.");
  return {
    verifiedAt: new Date(r.rows[0].verified_at).toISOString(),
    verifiedByName: me.name ?? null,
  };
}

export async function deleteLocalPlace(tx: Tx, id: string): Promise<void> {
  const r = await tx.query(`DELETE FROM local_guide_places WHERE id = $1`, [id]);
  if (!r.rowCount) throw notFound("Không tìm thấy địa điểm (hoặc bạn không có quyền xóa).");
}

export async function togglePlaceVote(tx: Tx, placeId: string): Promise<{ voted: boolean; helpfulCount: number }> {
  const me = (await tx.query<{ id: string | null }>("SELECT app.current_member_id() AS id")).rows[0]?.id;
  if (!me) throw badRequest("Tài khoản chưa gắn hồ sơ thành viên.");
  const del = await tx.query(`DELETE FROM local_guide_votes WHERE place_id = $1 AND member_id = $2`, [placeId, me]);
  let voted = false;
  if (!del.rowCount) {
    await tx.query(`INSERT INTO local_guide_votes (place_id, member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [placeId, me]);
    voted = true;
  }
  const c = (await tx.query<{ helpful_count: number }>(`SELECT helpful_count FROM local_guide_places WHERE id = $1`, [placeId])).rows[0];
  if (!c) throw notFound("Không tìm thấy địa điểm.");
  return { voted, helpfulCount: Number(c.helpful_count) || 0 };
}
