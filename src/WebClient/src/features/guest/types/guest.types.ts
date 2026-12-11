import { RoomStatus } from '../../rooms/types/room.types';

export interface PublicRoomItem {
  roomId: string;
  roomNumber: string;
  floor: number;
  basePricePerNight: number;
  roomStatus: RoomStatus;
  roomStatusName: string;
  roomTypeId: string;
  roomTypeCode: string;
  roomTypeName: string;
  maxOccupancy: number;
  isAvailableForDates?: boolean;
  isDemoFallback?: boolean;
}

export interface GuestAccountUser {
  guestId: string;
  fullName: string;
  phone: string;
  email?: string | null;
  isVip: boolean;
  accessToken: string;
}

export interface GuestBookingReceipt {
  bookingId: string;
  bookingCode?: string;
  roomId: string;
  roomNumber: string;
  roomTypeName: string;
  roomTypeCode: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  totalAmount: number;
  paidAmount?: number;
  pendingDepositAmount?: number;
  balanceDue?: number;
  specialRequests?: string;
  createdAt: string;
  syncedToServer: boolean;
}

export interface FloorTierProfile {
  floor: number;
  tierName: string;
  tierBadge: string;
  elevationLabel: string;
  summary: string;
  extraSqm: number;
  exclusivePerk: string;
}

export const FLOOR_TIER_PROFILES: Record<number, FloorTierProfile> = {
  1: {
    floor: 1,
    tierName: 'Vườn Rừng Nguyên Sinh',
    tierBadge: 'Sanctuary Ground',
    elevationLabel: 'Cao độ +0m · Tầng trệt',
    summary:
      'Ẩn mình sát mặt đất giữa vườn dương xỉ cổ thụ và suối đá róc rách, ưu tiên sự riêng tư mộc mạc và kết nối thiên nhiên trực tiếp.',
    extraSqm: 0,
    exclusivePerk: 'Sân vườn thảo mộc & Lối dạo rừng riêng',
  },
  2: {
    floor: 2,
    tierName: 'Tán Rừng Prestige',
    tierBadge: 'Canopy Prestige',
    elevationLabel: 'Cao độ +12m · Tầng tán lá',
    summary:
      'Nâng tầm giữa tầng tán cây cổ thụ với ban công gỗ rộng thoáng, nội thất gỗ tếch dát đồng và góc thưởng trà đón nắng xuyên lá.',
    extraSqm: 6,
    exclusivePerk: 'Trà chiều tại ban công tán rừng',
  },
  3: {
    floor: 3,
    tierName: 'Đỉnh Tán Executive',
    tierBadge: 'Executive Ridge',
    elevationLabel: 'Cao độ +24m · Tầng đỉnh tán',
    summary:
      'Vượt lên trên mái rừng xanh thẳm với trần gỗ cao thoáng, tường đá travertine nguyên khối và tầm nhìn toàn cảnh thung lũng sương sớm.',
    extraSqm: 14,
    exclusivePerk: 'Đặc quyền Forest Executive Lounge',
  },
  4: {
    floor: 4,
    tierName: 'Biển Mây Grand VIP',
    tierBadge: 'Cloudline Grand VIP',
    elevationLabel: 'Cao độ +36m · Tầng biển mây',
    summary:
      'Lơ lửng ngang tầng mây bồng bềnh với đá cẩm thạch tối màu, hồ ngâm kính tràn viền, quầy rượu riêng và không gian chuẩn thượng lưu.',
    extraSqm: 24,
    exclusivePerk: 'Check-in riêng tư & Champagne chào mừng',
  },
  5: {
    floor: 5,
    tierName: 'Hoàng Gia Sky Penthouse',
    tierBadge: 'Royal Sky Penthouse',
    elevationLabel: 'Cao độ +48m · Đỉnh đồi hoàng gia',
    summary:
      'Đỉnh cao nghỉ dưỡng độc bản 270° trên biển mây với trần gỗ vòm cao, hồ bơi vô cực tầng thượng, không gian tiếp khách thượng đỉnh và quản gia 24/7.',
    extraSqm: 38,
    exclusivePerk: 'Quản gia 24/7 · Xe Limousine · Sky Deck riêng',
  },
};

export const getFloorTierProfile = (floor: number): FloorTierProfile => {
  const normalized = Math.min(5, Math.max(1, Math.round(floor) || 1));
  return FLOOR_TIER_PROFILES[normalized];
};

/**
 * Phân bổ tinh tuyển 4–5 tuyệt tác mỗi tầng theo đúng cao độ kiến trúc thực tế (21 phòng độc bản):
 * - Tầng 1 (+0m): Vườn dương xỉ (GDN), Suối đá (STR), Vườn thiền Onsen (ZEN), Hiên hồ bơi đá (POL), Dinh thự gia đình rừng thông (FAM) — hoàn toàn ở mặt đất.
 * - Tầng 2 (+12m): Tán rừng (DLX), Hồ bơi tràn tán lá (POL), Thung lũng sương sớm (VLY), Onsen tán cổ thụ (ZEN).
 * - Tầng 3 (+24m): Thung lũng sương mù (VLY), Căn hộ gia đình sườn đồi (FAM), Đường chân trời (OCN), President VIP Suite (SUT).
 * - Tầng 4 (+36m): Đường chân trời biển mây (OCN), President VIP Suite (SUT), Onsen tầng mây (ZEN), Presidential Forest Villa (PRE).
 * - Tầng 5 (+48m): Sovereign Sky Penthouse (SUT), Presidential Forest Villa (PRE), Horizon Sky Suite (OCN), Royal Family Sky Residence (FAM).
 */
export const CURATED_FLOOR_ROOM_TYPES: Record<number, readonly string[]> = {
  1: ['GDN', 'STR', 'ZEN', 'POL', 'FAM'],
  2: ['DLX', 'POL', 'VLY', 'ZEN'],
  3: ['VLY', 'FAM', 'OCN', 'SUT'],
  4: ['OCN', 'SUT', 'ZEN', 'PRE'],
  5: ['SUT', 'PRE', 'OCN', 'FAM'],
};

export const curateBoutiqueRooms = (rooms: PublicRoomItem[]): PublicRoomItem[] => {
  if (!rooms.length) return [];

  const byFloor = new Map<number, PublicRoomItem[]>();
  for (const room of rooms) {
    const list = byFloor.get(room.floor) ?? [];
    list.push(room);
    byFloor.set(room.floor, list);
  }

  const curated: PublicRoomItem[] = [];
  const sortedFloors = Array.from(byFloor.keys()).sort((a, b) => a - b);

  for (const floor of sortedFloors) {
    const floorRooms = byFloor.get(floor) ?? [];
    const desiredCodes = CURATED_FLOOR_ROOM_TYPES[floor];

    if (!desiredCodes) {
      curated.push(...floorRooms.slice(0, 3));
      continue;
    }

    const picked: PublicRoomItem[] = [];
    const usedIds = new Set<string>();

    for (const code of desiredCodes) {
      const match = floorRooms.find(
        (r) =>
          !usedIds.has(r.roomId) &&
          r.roomTypeCode.toUpperCase() === code
      );
      if (match) {
        usedIds.add(match.roomId);
        picked.push(match);
      }
    }

    if (picked.length > 0) {
      curated.push(...picked);
    } else {
      curated.push(...floorRooms.slice(0, 2));
    }
  }

  return curated;
};

export interface RoomVisualProfile {
  image: string;
  nightImage: string;
  decorStyle: string;
  decorPalette: [string, string, string];
  areaSqm: number;
  bedConfig: string;
  viewLabel: string;
  description: string;
  amenities: string[];
  floorTier: FloorTierProfile;
}

type RoomPhotoSlug =
  | 'garden'
  | 'deluxe'
  | 'stream'
  | 'pool'
  | 'horizon'
  | 'valley'
  | 'zen'
  | 'family'
  | 'suite'
  | 'villa';

const SANCTUARY_PHOTO_SLUGS: readonly RoomPhotoSlug[] = [
  'deluxe',
  'garden',
  'stream',
  'pool',
  'horizon',
  'valley',
  'zen',
  'family',
  'suite',
  'villa',
];

const resolveFloorNumber = (
  floorOrOptions?: number | string | { floor?: number; roomNumber?: string }
): { floor: number; roomNumber?: string } => {
  if (typeof floorOrOptions === 'number') {
    return { floor: Math.min(5, Math.max(1, Math.round(floorOrOptions) || 1)) };
  }
  if (typeof floorOrOptions === 'string') {
    const parsedFloor = Number.parseInt(floorOrOptions.trim().charAt(0), 10);
    const floor = parsedFloor >= 1 && parsedFloor <= 5 ? parsedFloor : 1;
    return { floor, roomNumber: floorOrOptions };
  }
  if (floorOrOptions && typeof floorOrOptions === 'object') {
    const inferredFromNumber = floorOrOptions.roomNumber
      ? Number.parseInt(floorOrOptions.roomNumber.trim().charAt(0), 10)
      : NaN;
    const rawFloor =
      floorOrOptions.floor ??
      (inferredFromNumber >= 1 && inferredFromNumber <= 5 ? inferredFromNumber : 1);
    return {
      floor: Math.min(5, Math.max(1, Math.round(rawFloor) || 1)),
      roomNumber: floorOrOptions.roomNumber,
    };
  }
  return { floor: 1 };
};

const buildFloorRoomImagePath = (slug: RoomPhotoSlug, floor: number): string => {
  if (floor <= 1) {
    return `/images/room-sanctuary-${slug}.jpg`;
  }
  const clamped = Math.min(5, Math.max(2, floor));
  return `/images/room-f${clamped}-${slug}.jpg`;
};

const pickSlugByRoomNumber = (roomNumber?: string): RoomPhotoSlug => {
  if (!roomNumber) return SANCTUARY_PHOTO_SLUGS[0];
  let hash = 0;
  for (let i = 0; i < roomNumber.length; i += 1) {
    hash = (hash * 31 + roomNumber.charCodeAt(i)) >>> 0;
  }
  return SANCTUARY_PHOTO_SLUGS[hash % SANCTUARY_PHOTO_SLUGS.length];
};

const FLOOR_VIEW_SUFFIX: Record<number, string> = {
  1: '',
  2: ' · Tầng tán rừng cao',
  3: ' · Toàn cảnh đỉnh tán Executive',
  4: ' · Tầng biển mây Grand VIP',
  5: ' · Góc nhìn 270° Hoàng gia',
};

interface RoomDecorSignature {
  decorStyle: string;
  decorPalette: [string, string, string];
  viewOverride?: string;
  descriptionOverride?: string;
}

const ROOM_DECOR_SIGNATURES: Record<string, RoomDecorSignature> = {
  // Tầng 1 (+0m — Mặt đất)
  '1-garden': {
    decorStyle: 'Lam Gỗ Thông Xanh & Nhung Ngọc Rừng',
    decorPalette: ['#143326', '#4A5D3F', '#C5A25D'],
    viewOverride: 'Vườn dương xỉ, lan trắng & Lối đá rêu tầng trệt',
    descriptionOverride:
      'Tường lam gỗ sơn xanh thông thẳm phối trần gỗ tếch tối màu, thảm rêu dệt tay, chăn nhung ngọc lục bảo và cửa kính trượt mở thẳng ra lối đá vườn dương xỉ lan trắng tầng trệt.',
  },
  '1-stream': {
    decorStyle: 'Gỗ Tuyết Tùng & Kính Góc Ven Suối Rêu',
    decorPalette: ['#1B3B2B', '#5A3A24', '#8B9A74'],
    viewOverride: 'Dòng suối đá rêu phong & Tán rừng nguyên sinh',
    descriptionOverride:
      'Vách kính góc không cột mở trọn ra dòng suối đá róc rách ngay sát hiên, hòa cùng trần gỗ tuyết tùng trầm ấm, ghế da nâu cổ điển và bộ gối lanh xanh rêu dịu mắt.',
  },
  '1-zen': {
    decorStyle: 'Trà Thất Gỗ Tối & Bồn Onsen Đá Tảng',
    decorPalette: ['#1D3828', '#3F342A', '#8A9970'],
    viewOverride: 'Vườn rêu dương xỉ & Bồn khoáng đá nguyên khối',
    descriptionOverride:
      'Trà thất Á Đông bằng gỗ tối màu với hệ cửa trượt khung gỗ mở ra vườn dương xỉ xanh mướt, nổi bật bồn tắm khoáng nóng Onsen tạc nguyên khối từ đá núi lửa rêu phong.',
  },
  '1-pool': {
    decorStyle: 'Biệt Thự Đá Bazan & Hồ Bơi Rừng Thẳm',
    decorPalette: ['#16382B', '#2E2A26', '#D0A75A'],
    viewOverride: 'Hồ bơi đá bazan tràn viền ẩn giữa rừng cây',
    descriptionOverride:
      'Bungalow mái gỗ mở rộng trực tiếp ra hồ bơi đá bazan xanh thẳm ẩn mình dưới tán rừng rậm, thắp sáng bằng đèn lồng đồng thau ấm áp và hiên gỗ tếch riêng tư tuyệt đối.',
  },
  '1-family': {
    decorStyle: 'Dinh Thự Gỗ Tếch & Lò Sưởi Đá Cuội Rừng Thông',
    decorPalette: ['#1E3D2E', '#5C432D', '#D9CEB8'],
    viewOverride: 'Đồi thông xanh ngắt & Phòng khách kính thông tầng',
    descriptionOverride:
      'Dinh thự gia đình trần gỗ chóp cao ấm cúng với lò sưởi đá cuội rừng nguyên khối, bàn ăn gỗ nguyên tấm và bộ sofa lanh rộng mở hướng thẳng ra khu rừng thông xanh thẳm.',
  },
  // Tầng 2 (+12m — Tán rừng)
  '2-deluxe': {
    decorStyle: 'Giường Bốn Cột Gỗ Tếch & Nhung Rừng Sâu',
    decorPalette: ['#123629', '#4A3222', '#D4AD63'],
    viewOverride: 'Tầng tán cổ thụ 180° & Sương sớm đại ngàn',
    descriptionOverride:
      'Không gian giữa tầng tán lá với giường bốn cột gỗ tếch trầm, ghế loveseat bọc nhung xanh rừng sâu và hệ kính đen kịch trần ôm trọn biển cây nguyên sinh.',
  },
  '2-pool': {
    decorStyle: 'Hồ Bơi Đá Xanh Vươn Tán & Gỗ Óc Chó',
    decorPalette: ['#0E2F26', '#4D3321', '#C9A154'],
    viewOverride: 'Hồ bơi vô cực đá xanh lơ lửng trên ngọn cây',
    descriptionOverride:
      'Phòng ngủ ốp gỗ óc chó trầm mặc kết nối thẳng ra hồ bơi vô cực lát đá phiến xanh rêu vươn mình ngoạn mục trên tầng tán cây giữa sương sớm.',
  },
  '2-valley': {
    decorStyle: 'Đá Rêu Bazan & Ban Công Đèn Lồng Đồng',
    decorPalette: ['#193629', '#3D2F26', '#D1A658'],
    viewOverride: 'Thung lũng rừng mây lớp lớp & Hiên gỗ đèn lồng',
    descriptionOverride:
      'Tường đá rêu tối màu phối nội thất gỗ tếch thủ công, mở ra ban công gỗ rộng thắp đèn lồng đồng nhìn thẳng xuống thung lũng rừng xanh mờ sương.',
  },
  '2-zen': {
    decorStyle: 'Bình Phong Chạm Khắc Đông Dương & Bồn Đá Tán Lá',
    decorPalette: ['#173428', '#4F3523', '#CFA55B'],
    viewOverride: 'Hiên tắm đá nguyên khối giữa tầng tán cổ thụ',
    descriptionOverride:
      'Điểm nhấn bình phong gỗ chạm khắc Đông Dương cổ điển kết hợp bồn tắm đá bazan nguyên khối đặt ngay trên hiên gỗ lơ lửng giữa tán rừng xanh thẳm.',
  },
  // Tầng 3 (+24m — Đỉnh tán Executive)
  '3-valley': {
    decorStyle: 'Trần Gỗ Vòm Đỉnh Tán & Thảm Nhung Lục Bảo',
    decorPalette: ['#104031', '#4E3928', '#C6B499'],
    viewOverride: 'Đỉnh tán rừng mây & Ánh bình minh thung lũng',
    descriptionOverride:
      'Trần gỗ vòm cao thoáng phối mảng tường đá vân tự nhiên, thảm nhung xanh ngọc lục bảo sang trọng và góc kính toàn cảnh đón nắng sớm trên thung lũng đại ngàn.',
  },
  '3-family': {
    decorStyle: 'Pavilion Kính Giữa Tán Cây & Lò Sưởi Đá Đen',
    decorPalette: ['#163829', '#3A2B20', '#CFC7B8'],
    viewOverride: 'Pavilion 3 mặt kính bao quanh bởi đỉnh tán cổ thụ',
    descriptionOverride:
      'Biệt thự gia đình 3 mặt kính khung thép đen như nổi giữa ngọn cây, nổi bật trần dầm gỗ tối, lò sưởi đá bazan và bàn ăn tròn sum vầy giữa thiên nhiên.',
  },
  '3-horizon': {
    decorStyle: 'Bồn Đá Điêu Khắc & Kính Góc Đường Chân Trời',
    decorPalette: ['#1B352B', '#4A3122', '#D9B675'],
    viewOverride: 'Đường chân trời núi rừng & Bồn tắm đá cạnh kính',
    descriptionOverride:
      'Thiết kế tối giản sang trọng với vách lam gỗ óc chó, sofa cong lanh kem và bồn tắm đá bazan điêu khắc đặt ngay góc kính ngắm bình minh xuyên mây.',
  },
  '3-suite': {
    decorStyle: 'Cẩm Thạch Xanh Verde Alpi & Nhung Ngọc Lục Bảo',
    decorPalette: ['#0C3829', '#4A3121', '#C9A253'],
    viewOverride: 'Rặng núi rừng mây & Phòng khách lò sưởi đá xanh',
    descriptionOverride:
      'Suite thượng lưu với lò sưởi ốp đá cẩm thạch xanh Verde Alpi nguyên khối, trần gỗ ô bàn cờ, ghế bành nhung ngọc lục bảo và phòng ngủ bốn cột nhìn ra rặng núi.',
  },
  // Tầng 4 (+36m — Biển mây Grand VIP)
  '4-horizon': {
    decorStyle: 'Gỗ Óc Chó Thông Tầng & Nhung Rừng Hoàng Gia',
    decorPalette: ['#0D3B2C', '#563925', '#D6AF62'],
    viewOverride: 'Vách kính thông tầng ôm trọn biển mây bình minh',
    descriptionOverride:
      'Không gian thông tầng uy nghi ốp gỗ óc chó chạy rãnh tinh xảo, bộ sofa cong và giường lớn bọc nhung xanh rừng đậm hướng thẳng ra biển mây tầng cao.',
  },
  '4-suite': {
    decorStyle: 'Thư Viện Gỗ Cổ Điển & Màn Nhung Ngọc Lục Bảo',
    decorPalette: ['#0F3D2E', '#4F3422', '#D8B36A'],
    viewOverride: 'Lò sưởi kính 3 mặt & Bồn đồng trên biển mây',
    descriptionOverride:
      'Kiệt tác quý tộc trần gỗ ô bàn cờ trầm mặc, giường màn nhung xanh ngọc lục bảo, lò sưởi kính trung tâm, thư viện cổ điển và bồn tắm đồng thau giữa biển mây.',
  },
  '4-zen': {
    decorStyle: 'Hiên Lam Gỗ Nhật & Hồ Khoáng Bazan Tầng Mây',
    decorPalette: ['#14332A', '#3B2F27', '#C8A86C'],
    viewOverride: 'Hồ khoáng đá bazan bốc khói lơ lửng trên biển mây',
    descriptionOverride:
      'Không gian thiền định đỉnh cao với hệ lam gỗ che nắng tinh tế và hồ khoáng nóng tạc đá bazan tối màu mở trọn tầm nhìn xuống thung lũng mây bồng bềnh.',
  },
  '4-villa': {
    decorStyle: 'Cẩm Thạch Xanh Đại Ngàn & Hố Lửa Tầng Mây',
    decorPalette: ['#0B3629', '#3D2C20', '#D4AC5D'],
    viewOverride: 'Sảnh cẩm thạch xanh, kính thiên văn & Hố lửa trên mây',
    descriptionOverride:
      'Dinh thự tầng mây ấn tượng với vách đá cẩm thạch xanh vân ngọc, sofa nhung rừng sâu, dàn kèo gỗ bề thế mở thẳng ra sân hố lửa ngoài trời và kính thiên văn.',
  },
  // Tầng 5 (+48m — Hoàng Gia Sky Penthouse)
  '5-suite': {
    decorStyle: 'Hoàng Gia Nhung Lục Bảo & Đại Dương Cầm Piano',
    decorPalette: ['#0B4A37', '#4B3423', '#E0BE78'],
    viewOverride: 'Hồ bơi vô cực đỉnh mây & Phòng nhạc riêng',
    descriptionOverride:
      'Penthouse hoàng gia độc bản với giường bốn cột màn lụa ngọc lục bảo viền vàng, đàn đại dương cầm Grand Piano dưới đèn chùm pha lê và hồ bơi vô cực trên đỉnh núi.',
  },
  '5-villa': {
    decorStyle: 'Biệt Thự Kính Đỉnh Mây & Hố Lửa Tròn Hoàng Hôn',
    decorPalette: ['#143329', '#3A2E24', '#DFAC5A'],
    viewOverride: 'Dinh thự 2 tầng 270° trên biển mây & Hồ bơi lửa trại',
    descriptionOverride:
      'Tuyệt tác kiến trúc 2 tầng kính và gỗ tối trên đỉnh đồi cao nhất với hồ bơi vô cực rộng lớn, hố lửa tròn điêu khắc giữa mặt nước và tầm nhìn 270° trên biển mây.',
  },
  '5-horizon': {
    decorStyle: 'Vòm Bát Giác Gỗ Tếch & Salon Nhung Ngọc Hoàng Gia',
    decorPalette: ['#0A3829', '#533824', '#D7B060'],
    viewOverride: 'Toàn cảnh 270° biển mây & Quầy bar đồng cổ điển',
    descriptionOverride:
      'Penthouse trần gỗ vòm bát giác lộng lẫy với bộ salon nhung xanh ngọc lục bảo, quầy bar đồng thau ánh sáng ấm, đèn chùm pha lê và vách kính 270° giữa mây trời.',
  },
  '5-family': {
    decorStyle: 'Đại Sảnh Giếng Trời Gỗ Tếch & Thảm Nhung Rừng',
    decorPalette: ['#0E4030', '#503723', '#D5AE5E'],
    viewOverride: 'Đại sảnh gia đình 270° & Sân tiệc trên đỉnh núi',
    descriptionOverride:
      'Dinh thự gia đình thượng đỉnh với trần gỗ giếng trời hoành tráng, phòng khách sofa và thảm nhung xanh rừng sâu, bàn tiệc ngoài trời và kính thiên văn ngắm đỉnh núi.',
  },
};

const getFloorNightImagePath = (floor: number): string => {
  const clamped = Math.min(5, Math.max(1, Math.round(floor) || 1));
  return `/images/night-floor${clamped}.jpg`;
};

const elevateProfileForFloor = (
  slug: RoomPhotoSlug,
  base: Omit<RoomVisualProfile, 'image' | 'nightImage' | 'decorStyle' | 'decorPalette' | 'floorTier'>,
  floor: number
): RoomVisualProfile => {
  const floorTier = getFloorTierProfile(floor);
  const signature = ROOM_DECOR_SIGNATURES[`${floor}-${slug}`];
  const amenities =
    floor >= 2 && !base.amenities.includes(floorTier.exclusivePerk)
      ? [floorTier.exclusivePerk, ...base.amenities]
      : base.amenities;

  return {
    ...base,
    image: buildFloorRoomImagePath(slug, floor),
    nightImage: getFloorNightImagePath(floor),
    decorStyle: signature?.decorStyle ?? `${floorTier.tierName} Signature`,
    decorPalette: signature?.decorPalette ?? ['#0B1D16', '#C8A253', '#F2ECE0'],
    areaSqm: base.areaSqm + floorTier.extraSqm,
    viewLabel: signature?.viewOverride
      ? `${signature.viewOverride}${FLOOR_VIEW_SUFFIX[floor] ?? ''}`
      : `${base.viewLabel}${FLOOR_VIEW_SUFFIX[floor] ?? ''}`,
    description: signature?.descriptionOverride ?? base.description,
    amenities,
    floorTier,
  };
};

export const getRoomVisualProfile = (
  roomTypeCode: string,
  roomTypeName: string,
  floorOrOptions?: number | string | { floor?: number; roomNumber?: string }
): RoomVisualProfile => {
  const code = roomTypeCode.toUpperCase();
  const name = roomTypeName.toLowerCase();
  const { floor, roomNumber } = resolveFloorNumber(floorOrOptions);

  if (code.includes('PRE') || code.includes('VLA') || name.includes('villa')) {
    return elevateProfileForFloor(
      'villa',
      {
        areaSqm: 115,
        bedConfig: '2 Giường Super King + Hồ bơi vô cực riêng',
        viewLabel: 'Biệt thự đỉnh đồi · Hoàng hôn rừng thẳm',
        description:
          'Dinh thự biệt lập trên triền núi cao với hồ bơi vô cực nước ấm riêng biệt, phòng khách kính toàn cảnh và dịch vụ quản gia riêng 24/7.',
        amenities: [
          'Hồ bơi vô cực nước ấm riêng',
          'Quản gia & Đầu bếp riêng tại Villa',
          'Xe limousine đưa đón sân bay',
          'Rượu vang chào mừng & Minibar cao cấp',
          'Phòng xông hơi đá muối Himalaya',
          'Bữa sáng nổi tại hồ bơi (Floating Breakfast)',
        ],
      },
      floor
    );
  }

  if (code.includes('OCN') || name.includes('horizon')) {
    return elevateProfileForFloor(
      'horizon',
      {
        areaSqm: 64,
        bedConfig: '1 Giường King cỡ đại + Góc lounge đọc sách',
        viewLabel: 'Đường chân trời biển mây & bình minh',
        description:
          'Không gian Suite sở hữu tầm nhìn không giới hạn ra biển mây và ánh bình minh đầu ngày trên đại ngàn cùng bồn tắm đá tự nhiên nguyên khối.',
        amenities: [
          'Bữa sáng Buffet & Afternoon Tea',
          'Bồn tắm đá tự nhiên cạnh vách kính',
          'Đặc quyền Forest Sky Lounge',
          'Wi-Fi 6 tốc độ cao',
          'Máy pha cà phê Espresso',
          'Smart TV 65 inch',
        ],
      },
      floor
    );
  }

  if (code.includes('SUT') || code.includes('VIP') || name.includes('president') || name.includes('suite')) {
    return elevateProfileForFloor(
      'suite',
      {
        areaSqm: 78,
        bedConfig: '1 Giường Super King + Phòng khách gỗ tếch',
        viewLabel: 'Toàn cảnh thung lũng rừng mây 180°',
        description:
          'Không gian thượng lưu ẩn mình giữa tầng mây rừng nguyên sinh với hiên gỗ thắp đèn đồng ngắm sương sớm, tường đá bazan tự nhiên và quản gia riêng 24/7.',
        amenities: [
          'Bữa sáng Buffet & Forest Lounge',
          'Hiên gỗ ngắm biển mây & lò sưởi ngoài trời',
          'Đưa đón xe sang xuyên rừng',
          'Wi-Fi tốc độ cao',
          'Minibar thảo mộc chào mừng',
          'Ban công đón nắng xuyên tán lá',
        ],
      },
      floor
    );
  }

  if (code.includes('FAM') || name.includes('family') || name.includes('gia đình')) {
    return elevateProfileForFloor(
      'family',
      {
        areaSqm: 86,
        bedConfig: '1 Giường King + 2 Giường Đơn + Phòng sinh hoạt chung',
        viewLabel: 'Sườn đồi rừng nguyên sinh toàn cảnh',
        description:
          'Căn hộ nghỉ dưỡng 2 phòng ngủ kết nối phòng khách trần gỗ tếch cao vút cùng lò sưởi đá bazan và bàn ăn lớn dành trọn cho gia đình và nhóm bạn.',
        amenities: [
          '2 phòng ngủ & 2 phòng tắm riêng',
          'Phòng khách rộng + Bàn ăn gia đình',
          'Lò sưởi đá bazan & Góc sinh hoạt chung',
          'Bữa sáng cho cả gia đình 4 khách',
          'Wi-Fi 6 tốc độ cao',
          'Ban công đôi hướng đồi rừng sương sớm',
        ],
      },
      floor
    );
  }

  if (code.includes('ZEN') || name.includes('zen') || name.includes('onsen')) {
    return elevateProfileForFloor(
      'zen',
      {
        areaSqm: 58,
        bedConfig: '1 Giường Nhật Bản + Sân vườn thiền trúc',
        viewLabel: 'Sân vườn dương xỉ & Suối khoáng Onsen riêng',
        description:
          'Phòng phong cách Á Đông tối giản với bồn tắm khoáng nóng Onsen tạc từ đá núi lửa ngay hiên gỗ giữa tán rừng sương sớm, mang lại sự tĩnh tại tuyệt đối.',
        amenities: [
          'Bồn khoáng nóng Onsen riêng tư',
          'Sân vườn thiền & Trà đạo Nhật Bản',
          'Liệu trình xông tinh dầu sả chanh',
          'Bữa sáng thực dưỡng hoặc Buffet',
          'Wi-Fi 6 tốc độ cao',
          'Áo choàng Yukata & dép gỗ',
        ],
      },
      floor
    );
  }

  if (code.includes('VLY') || code.includes('PAN') || name.includes('valley') || name.includes('panamora') || name.includes('panorama')) {
    return elevateProfileForFloor(
      'valley',
      {
        areaSqm: 54,
        bedConfig: '1 Giường King + Hiên gỗ ngắm thung lũng',
        viewLabel: 'Thung lũng rừng sương mù lúc bình minh',
        description:
          'Ban công gỗ tếch rộng rãi vươn mình ra thung lũng đại ngàn phủ sương sớm, nơi lý tưởng để thưởng thức tách trà nóng và săn mây ngay tại phòng.',
        amenities: [
          'Ban công săn mây & thung lũng',
          'Bữa sáng Buffet quốc tế',
          'Bồn tắm nằm hướng núi',
          'Trà chiều & Bánh ngọt miễn phí',
          'Wi-Fi 6 tốc độ cao',
          'Loa Bluetooth Marshall',
        ],
      },
      floor
    );
  }

  if (code.includes('POL') || name.includes('pool') || name.includes('hồ bơi')) {
    return elevateProfileForFloor(
      'pool',
      {
        areaSqm: 50,
        bedConfig: '1 Giường King + Sàn đá tiếp giáp hồ bơi',
        viewLabel: 'Hồ bơi vô cực giữa tán rừng xanh',
        description:
          'Bước thẳng từ hiên phòng ra làn nước ấm của hồ bơi đá bazan tràn viền giữa rừng sương sớm, kết hợp ghế tắm nắng riêng và ánh đèn đồng ấm áp.',
        amenities: [
          'Lối đi thẳng ra hồ bơi vô cực',
          'Giường tắm nắng riêng trên hiên',
          'Bữa sáng Buffet quốc tế',
          '2 Cocktail chào mừng tại Pool Bar',
          'Wi-Fi 6 tốc độ cao',
          'Phòng tắm vòi sen mưa',
        ],
      },
      floor
    );
  }

  if (code.includes('STR') || name.includes('stream') || name.includes('suối')) {
    return elevateProfileForFloor(
      'stream',
      {
        areaSqm: 48,
        bedConfig: '1 Giường King gỗ tự nhiên + Vách kính tràn viền',
        viewLabel: 'Suối đá trong vắt & Thác rừng nguyên sinh',
        description:
          'Không gian gỗ tếch và đá bazan hướng thẳng dòng suối thác róc rách quanh năm, mở ra âm thanh thiên nhiên thuần khiết qua lớp kính tràn viền.',
        amenities: [
          'Tầm nhìn trực diện suối đá & thác rừng',
          'Hiên nghe tiếng suối & uống trà',
          'Bữa sáng Buffet quốc tế',
          'Ngâm chân thảo mộc buổi tối',
          'Wi-Fi 6 tốc độ cao',
          'Smart TV 55 inch',
        ],
      },
      floor
    );
  }

  if (code.includes('GDN') || name.includes('garden') || name.includes('vườn')) {
    return elevateProfileForFloor(
      'garden',
      {
        areaSqm: 38,
        bedConfig: '1 Giường Queen hoặc 2 Giường Đơn',
        viewLabel: 'Vườn dương xỉ & Thảo mộc nắng sớm',
        description:
          'Phòng nghỉ ấm cúng với cửa kính trượt dẫn thẳng ra khu vườn dương xỉ, bonsai và thảo mộc nhiệt đới lung linh ánh đèn đồng dưới tán rừng nguyên sinh.',
        amenities: [
          'Hiên sân vườn thảo mộc riêng',
          'Bữa sáng Buffet quốc tế',
          'Trà thảo mộc hữu cơ hái tại vườn',
          'Wi-Fi 6 tốc độ cao',
          'Máy pha cà phê & Minibar',
          'Smart TV 50 inch',
        ],
      },
      floor
    );
  }

  if (code.includes('DLX') || name.includes('deluxe')) {
    return elevateProfileForFloor(
      'deluxe',
      {
        areaSqm: 42,
        bedConfig: '1 Giường King hoặc 2 Giường Đơn',
        viewLabel: 'Hướng tán rừng nguyên sinh & nắng sớm',
        description:
          'Vách kính góc tràn viền mở ra khu rừng ngọc lục bảo, nội thất gỗ tếch ấm áp hòa cùng tiếng chim rừng và ánh bình minh xuyên tán lá.',
        amenities: [
          'Bữa sáng Buffet quốc tế',
          'Ban công ngắm tán rừng nguyên sinh',
          'Hồ bơi vô cực giữa ngọn cây',
          'Wi-Fi tốc độ cao',
          'Trà thảo mộc & Espresso',
          'Smart TV 55 inch',
        ],
      },
      floor
    );
  }

  return elevateProfileForFloor(
    pickSlugByRoomNumber(roomNumber),
    {
      areaSqm: 42,
      bedConfig: '1 Giường King hoặc 2 Giường Đơn',
      viewLabel: 'Hướng tán rừng thông & sương sớm',
      description:
        'Vách kính tràn viền mở ra khu rừng ngọc lục bảo, nội thất gỗ tếch ấm áp hòa cùng tiếng chim rừng và hương tinh dầu thông dịu nhẹ.',
      amenities: [
        'Bữa sáng Buffet quốc tế',
        'Ban công ngắm tán rừng nguyên sinh',
        'Hồ bơi vô cực giữa ngọn cây',
        'Wi-Fi tốc độ cao',
        'Trà thảo mộc & Espresso',
        'Smart TV 55 inch',
      ],
    },
    floor
  );
};

const FALLBACK_ROOM_TYPES: Array<{
  code: string;
  name: string;
  maxOccupancy: number;
  basePrice: number;
}> = [
  { code: 'GDN', name: 'Garden Retreat Deluxe', maxOccupancy: 2, basePrice: 1200000 },
  { code: 'DLX', name: 'Deluxe Ocean View', maxOccupancy: 2, basePrice: 1450000 },
  { code: 'STR', name: 'Stream Side Bungalow', maxOccupancy: 2, basePrice: 1750000 },
  { code: 'POL', name: 'Infinity Pool Terrace', maxOccupancy: 2, basePrice: 1950000 },
  { code: 'OCN', name: 'Horizon Deluxe Suite', maxOccupancy: 2, basePrice: 2150000 },
  { code: 'VLY', name: 'Misty Valley Premier', maxOccupancy: 3, basePrice: 2350000 },
  { code: 'ZEN', name: 'Onsen Zen Sanctuary', maxOccupancy: 2, basePrice: 2750000 },
  { code: 'FAM', name: 'Family Pine Residence', maxOccupancy: 4, basePrice: 3200000 },
  { code: 'SUT', name: 'President VIP Suite', maxOccupancy: 4, basePrice: 3800000 },
  { code: 'PRE', name: 'Presidential Forest Villa', maxOccupancy: 6, basePrice: 6500000 },
];

// Tạo đủ 5 tầng × 10 loại phòng = 50 phòng hiển thị dự phòng khi offline
export const FALLBACK_PUBLIC_ROOMS: PublicRoomItem[] = Array.from(
  { length: 5 },
  (_, floorIdx) => {
    const floor = floorIdx + 1;
    return FALLBACK_ROOM_TYPES.map((rt, typeIdx) => {
      const roomNumber = `${floor}${String(typeIdx + 1).padStart(2, '0')}`;
      return {
        roomId: `demo-room-${roomNumber}`,
        roomNumber,
        floor,
        basePricePerNight: rt.basePrice + floorIdx * 100000,
        roomStatus: RoomStatus.Available,
        roomStatusName: 'Available',
        roomTypeId: `demo-type-${rt.code.toLowerCase()}`,
        roomTypeCode: rt.code,
        roomTypeName: rt.name,
        maxOccupancy: rt.maxOccupancy,
        isDemoFallback: true,
      };
    });
  }
).flat();

export interface PublicMenuItem {
  id: string;
  code: string;
  name: string;
  category: string;
  description?: string | null;
  price: number;
}

export const FALLBACK_PUBLIC_MENU: PublicMenuItem[] = [
  {
    id: 'demo-menu-1',
    code: 'KV-01',
    name: 'Gỏi Cuốn Tôm Thịt Hữu Cơ',
    category: 'Khai vị',
    description: 'Tôm sú tươi cuốn cùng rau mầm Đà Lạt và nước chấm đậu phộng rang thủ công.',
    price: 95000,
  },
  {
    id: 'demo-menu-2',
    code: 'KV-02',
    name: 'Súp Bào Ngư Hải Sâm',
    category: 'Khai vị',
    description: 'Nước dùng gà hầm 12 giờ thanh ngọt cùng bào ngư non và nấm đông cô.',
    price: 185000,
  },
  {
    id: 'demo-menu-3',
    code: 'PHO-01',
    name: 'Phở Bò Đặc Biệt',
    category: 'Món chính',
    description: 'Nước dùng xương ống ninh 24 giờ, thịt bò thăn mềm và thảo mộc truyền thống.',
    price: 85000,
  },
  {
    id: 'demo-menu-4',
    code: 'COM-01',
    name: 'Cơm Chiên Hải Sản',
    category: 'Món chính',
    description: 'Cơm hạt tơi vàng ươm đảo chảo lửa lớn cùng tôm sú, mực ống và trứng cá chuồn.',
    price: 120000,
  },
  {
    id: 'demo-menu-5',
    code: 'HS-01',
    name: 'Tôm Hùm Nướng Bơ Tỏi Mỹ Khê',
    category: 'Hải sản',
    description: 'Tôm hùm bông đánh bắt trong ngày nướng bơ Pháp, tỏi phi vàng và tiêu xanh Phú Quốc.',
    price: 680000,
  },
  {
    id: 'demo-menu-6',
    code: 'HS-02',
    name: 'Cá Hồi Na Uy Áp Chảo Sốt Chanh Dây',
    category: 'Hải sản',
    description: 'Phi lê cá hồi áp chảo da giòn ăn kèm măng tây nướng và sốt chanh dây sánh mịn.',
    price: 320000,
  },
  {
    id: 'demo-menu-7',
    code: 'DRK-03',
    name: 'Cocktail ASA Sunset Signature',
    category: 'Đồ uống',
    description: 'Rượu Rum ủ gỗ sồi hòa quyện chanh dây, xoài chín và hương thảo tươi.',
    price: 165000,
  },
  {
    id: 'demo-menu-8',
    code: 'TM-01',
    name: 'Bánh Mousse Xoài Cát Hòa Lộc',
    category: 'Tráng miệng',
    description: 'Lớp mousse mịn tan làm từ xoài chín mọng kết hợp cốt bánh hạnh nhân.',
    price: 90000,
  },
];
