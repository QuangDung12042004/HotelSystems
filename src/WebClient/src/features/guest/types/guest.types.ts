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
      image: '/images/room-suite.jpg',
      areaSqm: 78,
      bedConfig: '1 Giường Super King + Phòng khách riêng',
      viewLabel: 'Toàn cảnh vịnh biển 180°',
      description:
        'Không gian thượng lưu với phòng khách tách biệt, bồn tắm đá nguyên khối hướng biển, dịch vụ quản gia riêng 24/7 và đặc quyền Executive Lounge.',
      amenities: [
        'Bữa sáng Buffet & Lounge',
        'Bồn tắm đá hướng biển',
        'Đưa đón sân bay riêng',
        'Wi-Fi tốc độ cao',
        'Minibar chào mừng miễn phí',
        'Ban công rộng ngắm hoàng hôn',
      ],
    };
  }

  return {
    image: '/images/room-deluxe.jpg',
    areaSqm: 42,
    bedConfig: '1 Giường King hoặc 2 Giường Đơn',
    viewLabel: 'Hướng biển & Bãi cát trắng',
    description:
      'Thiết kế đương đại giao hòa cùng ánh sáng tự nhiên, nội thất gỗ sồi ấm áp, ban công riêng đón gió biển và không gian nghỉ dưỡng yên tĩnh tuyệt đối.',
    amenities: [
      'Bữa sáng Buffet quốc tế',
      'Ban công hướng biển',
      'Hồ bơi vô cực miễn phí',
      'Wi-Fi tốc độ cao',
      'Máy pha cà phê Espresso',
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
