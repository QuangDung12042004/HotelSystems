import type { Room } from '../types'

export const sampleRooms: Room[] = [
  {
    id: 'room-101',
    roomNumber: '101',
    floor: 1,
    status: 'Available',
    basePricePerNight: 850000,
  },
  {
    id: 'room-102',
    roomNumber: '102',
    floor: 1,
    status: 'Occupied',
    basePricePerNight: 950000,
  },
  {
    id: 'room-201',
    roomNumber: '201',
    floor: 2,
    status: 'Dirty',
    basePricePerNight: 1100000,
  },
  {
    id: 'room-202',
    roomNumber: '202',
    floor: 2,
    status: 'Maintenance',
    basePricePerNight: 1200000,
  },
  {
    id: 'room-301',
    roomNumber: '301',
    floor: 3,
    status: 'Available',
    basePricePerNight: 1350000,
  },
  {
    id: 'room-302',
    roomNumber: '302',
    floor: 3,
    status: 'Occupied',
    basePricePerNight: 1450000,
  },
]

