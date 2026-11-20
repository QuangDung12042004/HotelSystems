import * as yup from 'yup';

// Khớp quy tắc Domain Room.cs
export const createRoomSchema = yup.object({
  roomNumber: yup
    .string()
    .trim()
    .required('Số phòng không được để trống.')
    .max(10, 'Số phòng tối đa 10 ký tự.'),
  floor: yup
    .number()
    .typeError('Tầng phải là một con số.')
    .integer('Số tầng phải là số nguyên.')
    .min(1, 'Số tầng phải lớn hơn 0.')
    .max(99, 'Số tầng tối đa 99.')
    .required('Vui lòng nhập số tầng.'),
  roomTypeId: yup
    .string()
    .uuid('Mã hạng phòng (RoomTypeId) phải đúng định dạng UUID/GUID.')
    .required('Vui lòng chọn hoặc nhập mã hạng phòng.'),
  basePricePerNight: yup
    .number()
    .typeError('Giá phòng phải là số.')
    .min(0, 'Giá phòng mỗi đêm không được âm.')
    .required('Vui lòng nhập giá phòng.'),
});

export type CreateRoomFormValues = yup.InferType<typeof createRoomSchema>;

// Khớp quy tắc Domain RoomType.cs
export const createRoomTypeSchema = yup.object({
  code: yup
    .string()
    .trim()
    .min(2, 'Mã hạng phòng tối thiểu 2 ký tự.')
    .max(12, 'Mã hạng phòng tối đa 12 ký tự.')
    .matches(/^[a-zA-Z0-9_-]+$/, 'Mã chỉ gồm chữ cái, số, dấu gạch ngang hoặc gạch dưới.')
    .required('Mã hạng phòng không được để trống.'),
  name: yup
    .string()
    .trim()
    .min(2, 'Tên hạng phòng tối thiểu 2 ký tự.')
    .max(100, 'Tên hạng phòng tối đa 100 ký tự.')
    .required('Tên hạng phòng không được để trống.'),
  maxOccupancy: yup
    .number()
    .typeError('Sức chứa phải là số.')
    .integer('Sức chứa phải là số nguyên.')
    .min(1, 'Sức chứa tối thiểu 1 khách.')
    .max(20, 'Sức chứa tối đa 20 khách.')
    .required('Vui lòng nhập sức chứa tối đa.'),
  defaultPricePerNight: yup
    .number()
    .typeError('Giá mặc định phải là số.')
    .min(0, 'Giá mặc định không được âm.')
    .required('Vui lòng nhập giá mặc định mỗi đêm.'),
});

export type CreateRoomTypeFormValues = yup.InferType<typeof createRoomTypeSchema>;

// Khớp quy tắc Domain Booking.cs
export const checkInSchema = yup.object({
  guestName: yup
    .string()
    .trim()
    .min(2, 'Tên khách hàng tối thiểu 2 ký tự.')
    .max(100, 'Tên khách hàng tối đa 100 ký tự.')
    .required('Tên khách hàng không được để trống.'),
  guestPhone: yup
    .string()
    .trim()
    .matches(/^[0-9+\-\s]{8,15}$/, 'Số điện thoại không hợp lệ (8–15 chữ số).')
    .required('Số điện thoại không được để trống.'),
  checkInDate: yup
    .string()
    .required('Vui lòng chọn ngày nhận phòng.'),
  checkOutDate: yup
    .string()
    .required('Vui lòng chọn ngày trả phòng.')
    .test(
      'is-after-checkin',
      'Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.',
      function (value) {
        const { checkInDate } = this.parent;
        if (!value || !checkInDate) return true;
        return new Date(value).getTime() > new Date(checkInDate).getTime();
      }
    ),
  checkInImmediately: yup.boolean().default(true),
});

export type CheckInFormValues = yup.InferType<typeof checkInSchema>;

// Khớp quy tắc Domain Booking.CheckOutGuest
export const checkOutSchema = yup.object({
  additionalPosCharges: yup
    .number()
    .typeError('Phụ thu dịch vụ phải là một con số.')
    .min(0, 'Phụ thu dịch vụ không được âm.')
    .required('Nhập 0 nếu không phát sinh phụ thu.'),
});

export type CheckOutFormValues = yup.InferType<typeof checkOutSchema>;
