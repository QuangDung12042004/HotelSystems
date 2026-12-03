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

export interface RoomVisualProfile {
  image: string;
  areaSqm: number;
  bedConfig: string;
  viewLabel: string;
  description: string;
  amenities: string[];
}

export const getRoomVisualProfile = (
  roomTypeCode: string,
  roomTypeName: string
): RoomVisualProfile => {
  const code = roomTypeCode.toUpperCase();
  const name = roomTypeName.toLowerCase();

  if (code.includes('PRE') || code.includes('VLA') || name.includes('villa')) {
    return {
      image: '/images/room-villa.jpg',
      areaSqm: 115,
      bedConfig: '2 Giường Super King + Hồ bơi vô cực riêng',
      viewLabel: 'Biệt thự đỉnh đồi · Hoàng hôn rừng thẳm',
      description:
        'Dinh thự biệt lập trên triền núi cao với hồ bơi vô cực nước ấm riêng biệt, phòng khách kính toàn cảnh hoàng hôn và dịch vụ quản gia riêng 24/7.',
      amenities: [
        'Hồ bơi vô cực nước ấm riêng',
        'Quản gia & Đầu bếp riêng tại Villa',
        'Xe limousine đưa đón sân bay',
        'Rượu vang chào mừng & Minibar cao cấp',
        'Phòng xông hơi đá muối Himalaya',
        'Bữa sáng nổi tại hồ bơi (Floating Breakfast)',
      ],
    };
  }

  if (code.includes('SUT') || code.includes('VIP') || name.includes('president') || name.includes('suite')) {
    if (code.includes('OCN') || name.includes('horizon')) {
      return {
        image: '/images/room-suite.jpg',
        areaSqm: 64,
        bedConfig: '1 Giường King cỡ đại + Góc lounge đọc sách',
        viewLabel: 'Đường chân trời biển mây & bình minh',
        description:
          'Không gian Suite tầng cao sở hữu tầm nhìn không giới hạn ra biển mây và ánh bình minh đầu ngày cùng bồn tắm đá cẩm thạch.',
        amenities: [
          'Bữa sáng Buffet & Afternoon Tea',
          'Bồn tắm đá cẩm thạch cạnh cửa kính',
          'Đặc quyền Forest Sky Lounge',
          'Wi-Fi 6 tốc độ cao',
          'Máy pha cà phê Espresso',
          'Smart TV 65 inch',
        ],
      };
    }

    return {
      image: '/images/forest-suite.jpg',
      areaSqm: 78,
      bedConfig: '1 Giường Super King + Phòng khách gỗ tếch',
      viewLabel: 'Toàn cảnh thung lũng rừng mây 180°',
      description:
        'Biệt thự ẩn mình giữa tầng mây rừng nguyên sinh với hồ ngâm đá tự nhiên hướng thung lũng, hiên gỗ ngắm sương sớm và quản gia riêng 24/7.',
      amenities: [
        'Bữa sáng Buffet & Forest Lounge',
        'Hồ ngâm đá tự nhiên giữa tán rừng',
        'Đưa đón xe sang xuyên rừng',
        'Wi-Fi tốc độ cao',
        'Minibar thảo mộc chào mừng',
        'Ban công đón nắng xuyên tán lá',
      ],
    };
  }

  if (code.includes('FAM') || name.includes('family') || name.includes('gia đình')) {
    return {
      image: '/images/room-family.jpg',
      areaSqm: 86,
      bedConfig: '1 Giường King + 2 Giường Đơn + Phòng sinh hoạt chung',
      viewLabel: 'Sườn đồi thông xanh toàn cảnh',
      description:
        'Căn hộ nghỉ dưỡng 2 phòng ngủ kết nối phòng khách ấm cúng với lò sưởi đá tự nhiên, bàn ăn gỗ sồi dành trọn cho gia đình và nhóm bạn.',
      amenities: [
        '2 phòng ngủ & 2 phòng tắm riêng',
        'Phòng khách rộng + Bàn ăn gia đình',
        'Lò sưởi & Góc vui chơi trẻ em',
        'Bữa sáng cho cả gia đình 4 khách',
        'Wi-Fi 6 tốc độ cao',
        'Ban công đôi hướng đồi thông',
      ],
    };
  }

  if (code.includes('ZEN') || name.includes('zen') || name.includes('onsen')) {
    return {
      image: '/images/room-zen.jpg',
      areaSqm: 58,
      bedConfig: '1 Giường Nhật Bản + Sân vườn thiền trúc',
      viewLabel: 'Sân vườn trúc & Suối khoáng Onsen riêng',
      description:
        'Phòng phong cách Á Đông tối giản với bồn tắm khoáng nóng Onsen tạc từ đá tự nhiên ngay hiên tre trúc, mang lại sự tĩnh tại tuyệt đối.',
      amenities: [
        'Bồn khoáng nóng Onsen riêng tư',
        'Sân vườn thiền & Trà đạo Nhật Bản',
        'Liệu trình xông tinh dầu sả chanh',
        'Bữa sáng thực dưỡng hoặc Buffet',
        'Wi-Fi 6 tốc độ cao',
        'Áo choàng Yukata & dép gỗ',
      ],
    };
  }

  if (code.includes('VLY') || code.includes('PAN') || name.includes('valley') || name.includes('panamora') || name.includes('panorama')) {
    return {
      image: '/images/room-valley.jpg',
      areaSqm: 54,
      bedConfig: '1 Giường King + Sofa ngắm thung lũng',
      viewLabel: 'Thung lũng thông sương mù lúc bình minh',
      description:
        'Ban công gỗ rộng rãi vươn mình ra thung lũng thông phủ sương sớm, nơi lý tưởng để thưởng thức tách trà nóng và săn mây ngay tại phòng.',
      amenities: [
        'Ban công săn mây & thung lũng',
        'Bữa sáng Buffet quốc tế',
        'Bồn tắm nằm hướng núi',
        'Trà chiều & Bánh ngọt miễn phí',
        'Wi-Fi 6 tốc độ cao',
        'Loa Bluetooth Marshall',
      ],
    };
  }

  if (code.includes('POL') || name.includes('pool') || name.includes('hồ bơi')) {
    return {
      image: '/images/forest-pool.jpg',
      areaSqm: 50,
      bedConfig: '1 Giường King + Sàn gỗ tiếp giáp hồ bơi',
      viewLabel: 'Hồ bơi vô cực giữa tán rừng xanh',
      description:
        'Bước thẳng từ hiên phòng ra làn nước mát lành của hồ bơi tràn viền giữa rừng, kết hợp ghế tắm nắng riêng và đồ uống nhiệt đới.',
      amenities: [
        'Lối đi thẳng ra hồ bơi vô cực',
        'Giường tắm nắng riêng trên hiên',
        'Bữa sáng Buffet quốc tế',
        '2 Cocktail chào mừng tại Pool Bar',
        'Wi-Fi 6 tốc độ cao',
        'Phòng tắm vòi sen mưa',
      ],
    };
  }

  if (code.includes('STR') || name.includes('stream') || name.includes('suối')) {
    return {
      image: '/images/room-stream.jpg',
      areaSqm: 48,
      bedConfig: '1 Giường King gỗ tự nhiên + Vách kính tràn viền',
      viewLabel: 'Suối đá trong vắt & Rừng dương xỉ',
      description:
        'Bungalow gỗ ấm áp nằm ngay bên dòng suối đá róc rách quanh năm, mở ra âm thanh thiên nhiên thuần khiết qua lớp kính tràn viền.',
      amenities: [
        'Tầm nhìn trực diện suối đá tự nhiên',
        'Hiên nghe tiếng suối & uống trà',
        'Bữa sáng Buffet quốc tế',
        'Ngâm chân thảo mộc buổi tối',
        'Wi-Fi 6 tốc độ cao',
        'Smart TV 55 inch',
      ],
    };
  }

  if (code.includes('GDN') || name.includes('garden') || name.includes('vườn')) {
    return {
      image: '/images/room-garden.jpg',
      areaSqm: 38,
      bedConfig: '1 Giường Queen hoặc 2 Giường Đơn',
      viewLabel: 'Vườn thảo mộc & Hoa nhiệt đới nắng sớm',
      description:
        'Phòng nghỉ tràn ngập ánh nắng sớm với cửa kính trượt dẫn thẳng ra khu vườn thảo mộc xanh mướt, nội thất gỗ sồi và vải lanh mộc mạc.',
      amenities: [
        'Hiên sân vườn thảo mộc riêng',
        'Bữa sáng Buffet quốc tế',
        'Trà thảo mộc hữu cơ hái tại vườn',
        'Wi-Fi 6 tốc độ cao',
        'Máy pha cà phê & Minibar',
        'Smart TV 50 inch',
      ],
    };
  }

  if (code.includes('OCN')) {
    return {
      image: '/images/room-deluxe.jpg',
      areaSqm: 45,
      bedConfig: '1 Giường King hướng biển & rặng thông',
      viewLabel: 'Vịnh xanh & Đường chân trời phía Đông',
      description:
        'Sự giao hòa giữa sắc xanh đại dương và tán rừng nhiệt đới với không gian thiết kế hiện đại, thanh lịch và yên tĩnh.',
      amenities: [
        'Ban công hướng vịnh biển & rừng thông',
        'Bữa sáng Buffet quốc tế',
        'Hồ bơi vô cực giữa ngọn cây',
        'Wi-Fi 6 tốc độ cao',
        'Minibar & Espresso',
        'Smart TV 55 inch',
      ],
    };
  }

  return {
    image: '/images/forest-deluxe.jpg',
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
  };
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
