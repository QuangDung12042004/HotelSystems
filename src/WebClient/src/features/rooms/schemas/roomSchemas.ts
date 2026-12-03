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
  guestEmail: yup
    .string()
    .trim()
    .email('Địa chỉ email không hợp lệ.')
    .max(100, 'Email tối đa 100 ký tự.')
    .optional(),
  adults: yup
    .number()
    .typeError('Số người lớn phải là số.')
    .integer()
    .min(1, 'Ít nhất 1 người lớn.')
    .max(20, 'Tối đa 20 người lớn.')
    .default(1),
  children: yup
    .number()
    .typeError('Số trẻ em phải là số.')
    .integer()
    .min(0, 'Số trẻ em không được âm.')
    .max(20, 'Tối đa 20 trẻ em.')
    .default(0),
  specialRequests: yup
    .string()
    .trim()
    .max(500, 'Yêu cầu đặc biệt tối đa 500 ký tự.')
    .optional(),
  identityType: yup.number().oneOf([1, 2]).default(1),
  identityNumber: yup
    .string()
    .trim()
    .max(50, 'Số giấy tờ tối đa 50 ký tự.')
    .optional(),
  nationality: yup
    .string()
    .trim()
    .max(50, 'Quốc tịch tối đa 50 ký tự.')
    .default('VN'),
});

export type CheckInFormValues = yup.InferType<typeof checkInSchema>;

// Quy tắc bắt buộc khai báo CCCD / Hộ chiếu khi làm thủ tục nhận phòng (Check-in)
export const checkInIdentitySchema = yup.object({
  identityType: yup
    .number()
    .oneOf([1, 2], 'Loại giấy tờ phải là CCCD (1) hoặc Hộ chiếu (2).')
    .required('Vui lòng chọn loại giấy tờ.'),
  identityNumber: yup
    .string()
    .trim()
    .min(5, 'Số CCCD / Hộ chiếu tối thiểu 5 ký tự.')
    .max(50, 'Số CCCD / Hộ chiếu tối đa 50 ký tự.')
    .matches(/^[A-Za-z0-9-]+$/, 'Số giấy tờ chỉ gồm chữ cái, chữ số hoặc dấu gạch ngang.')
    .required('Vui lòng nhập số CCCD / Hộ chiếu để khai báo tạm trú.'),
  nationality: yup
    .string()
    .trim()
    .min(2, 'Mã quốc tịch tối thiểu 2 ký tự (VD: VN).')
    .max(50, 'Quốc tịch tối đa 50 ký tự.')
    .required('Vui lòng nhập quốc tịch.'),
});

export type CheckInIdentityFormValues = yup.InferType<typeof checkInIdentitySchema>;

// Khớp quy tắc Domain Booking.CheckOutGuest
export const checkOutSchema = yup.object({
  additionalPosCharges: yup
    .number()
    .typeError('Phụ thu dịch vụ phải là một con số.')
    .min(0, 'Phụ thu dịch vụ không được âm.')
    .required('Nhập 0 nếu không phát sinh phụ thu.'),
});

export type CheckOutFormValues = yup.InferType<typeof checkOutSchema>;
