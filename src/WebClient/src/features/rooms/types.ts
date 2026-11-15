export const roomStatuses = [
  'Available',
  'Occupied',
  'Dirty',
  'Maintenance',
] as const

export type RoomStatus = (typeof roomStatuses)[number]

export interface Room {
  id: string
  roomNumber: string
  floor: number
  status: RoomStatus
  basePricePerNight: number
}

