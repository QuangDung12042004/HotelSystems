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

export interface GuestBookingReceipt {
  bookingId: string;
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

  if (code.includes('SUT') || code.includes('VIP') || name.includes('suite') || name.includes('vip')) {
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

// Dữ liệu hiển thị dự phòng nếu Backend chưa restart để bật endpoint /api/rooms/public
export const FALLBACK_PUBLIC_ROOMS: PublicRoomItem[] = [
  {
    roomId: 'demo-room-101',
    roomNumber: '101',
    floor: 1,
    basePricePerNight: 1200000,
    roomStatus: RoomStatus.Available,
    roomStatusName: 'Available',
    roomTypeId: 'demo-type-dlx',
    roomTypeCode: 'DLX',
    roomTypeName: 'Deluxe Ocean View',
    maxOccupancy: 2,
    isDemoFallback: true,
  },
  {
    roomId: 'demo-room-102',
    roomNumber: '102',
    floor: 1,
    basePricePerNight: 1200000,
    roomStatus: RoomStatus.Available,
    roomStatusName: 'Available',
    roomTypeId: 'demo-type-dlx',
    roomTypeCode: 'DLX',
    roomTypeName: 'Deluxe Ocean View',
    maxOccupancy: 2,
    isDemoFallback: true,
  },
  {
    roomId: 'demo-room-201',
    roomNumber: '201',
    floor: 2,
    basePricePerNight: 2500000,
    roomStatus: RoomStatus.Available,
    roomStatusName: 'Available',
    roomTypeId: 'demo-type-sut',
    roomTypeCode: 'SUT',
    roomTypeName: 'President VIP Suite',
    maxOccupancy: 4,
    isDemoFallback: true,
  },
];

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
