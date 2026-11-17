export enum RoomStatus {
    Available = 1,
    Occupied = 2,
    Dirty = 3,
    Maintenance = 4,
}

// Khớp 100% với RoomRackDto.cs từ Stored Procedure sp_GetRoomRack trả về
export interface RoomRackItem {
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
    currentBookingId: string | null;
    currentBookingCode: string | null;
    currentGuestName: string | null;
    checkInDate: string | null;
    checkOutDate: string | null;
}

export interface CreateRoomPayload {
    roomNumber: string;
    floor: number;
    roomTypeId: string;
    basePricePerNight: number;
}