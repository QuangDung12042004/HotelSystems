import * as yup from 'yup';

export const loginSchema = yup.object({
  username: yup
    .string()
    .trim()
    .required('Vui lòng nhập tên đăng nhập.'),
  password: yup
    .string()
    .required('Vui lòng nhập mật khẩu.'),
});

export type LoginFormValues = yup.InferType<typeof loginSchema>;

export const registerStaffSchema = yup.object({
  userName: yup
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự.')
    .max(50, 'Tên đăng nhập tối đa 50 ký tự.')
    .matches(/^[a-zA-Z0-9._-]+$/, 'Chỉ dùng chữ cái, số và ký tự ., _, -.')
    .required('Vui lòng nhập tên đăng nhập.'),
  fullName: yup
    .string()
    .trim()
    .min(2, 'Họ tên tối thiểu 2 ký tự.')
    .max(100, 'Họ tên tối đa 100 ký tự.')
    .required('Vui lòng nhập họ tên nhân viên.'),
  role: yup
    .string()
    .oneOf(['Admin', 'Manager', 'Receptionist', 'Cashier'], 'Vai trò không hợp lệ.')
    .required('Vui lòng chọn vai trò.'),
  password: yup
    .string()
    .min(6, 'Mật khẩu phải có ít nhất 6 ký tự.')
    .required('Vui lòng nhập mật khẩu.'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Mật khẩu xác nhận không khớp.')
    .required('Vui lòng xác nhận mật khẩu.'),
});

export type RegisterStaffFormValues = yup.InferType<typeof registerStaffSchema>;
