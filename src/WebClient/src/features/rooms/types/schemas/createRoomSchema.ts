import * as yup from 'yup';

// Khớp hoàn toàn với quy tắc kiểm tra trong Constructor của class Room.cs ở tầng Domain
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
        .required('Vui lòng nhập số tầng.'),
    roomTypeId: yup
        .string()
        .uuid('Mã Hạng phòng (RoomTypeId) phải đúng định dạng UUID/GUID.')
        .required('Bắt buộc phải nhập RoomTypeId.'),
    basePricePerNight: yup
        .number()
        .typeError('Giá phòng phải là số.')
        .min(0, 'Giá phòng mỗi đêm không được âm.')
        .required('Vui lòng nhập giá phòng.'),
});

export type CreateRoomFormValues = yup.InferType<typeof createRoomSchema>;