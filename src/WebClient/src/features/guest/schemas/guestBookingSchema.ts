import * as yup from 'yup';

export const guestBookingSchema = yup.object({
  guestName: yup
    .string()
    .trim()
    .min(2, 'Vui lòng nhập họ tên đầy đủ (tối thiểu 2 ký tự).')
    .max(100, 'Họ tên tối đa 100 ký tự.')
    .required('Họ tên khách hàng không được để trống.'),
  guestPhone: yup
    .string()
    .trim()
    .matches(/^[0-9+\-\s]{8,15}$/, 'Số điện thoại không hợp lệ (8–15 chữ số).')
    .required('Số điện thoại liên hệ không được để trống.'),
  guestEmail: yup
    .string()
    .trim()
    .email('Địa chỉ email không đúng định dạng.')
    .default(''),
  checkInDate: yup
    .string()
    .required('Vui lòng chọn ngày nhận phòng.'),
  checkOutDate: yup
    .string()
    .required('Vui lòng chọn ngày trả phòng.')
    .test(
      'checkout-after-checkin',
      'Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.',
      function (value) {
        const { checkInDate } = this.parent;
        if (!value || !checkInDate) return true;
        return new Date(value).getTime() > new Date(checkInDate).getTime();
      }
    ),
  guests: yup
    .number()
    .typeError('Số lượng người lớn phải là số.')
    .integer('Số người lớn phải là số nguyên.')
    .min(1, 'Tối thiểu 1 người lớn.')
    .required('Vui lòng chọn số người lớn.'),
  children: yup
    .number()
    .typeError('Số trẻ em phải là số.')
    .integer('Số trẻ em phải là số nguyên.')
    .min(0, 'Số trẻ em không được âm.')
    .default(0),
  specialRequests: yup
    .string()
    .trim()
    .max(300, 'Ghi chú tối đa 300 ký tự.')
    .default(''),
});

export type GuestBookingFormValues = yup.InferType<typeof guestBookingSchema>;
