import { useForm, type UseFormRegisterReturn } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'

import type { Room } from '../types'

const createRoomSchema = yup.object({
  roomNumber: yup.string().trim().required('Số phòng là bắt buộc'),
  floor: yup
    .number()
    .typeError('Tầng phải là số')
    .integer('Tầng phải là số nguyên')
    .moreThan(0, 'Tầng phải lớn hơn 0')
    .required('Tầng là bắt buộc'),
  basePricePerNight: yup
    .number()
    .typeError('Giá phòng phải là số')
    .min(0, 'Giá phòng không được âm')
    .required('Giá phòng là bắt buộc'),
})

type CreateRoomFormValues = yup.InferType<typeof createRoomSchema>

interface CreateRoomModalProps {
  onClose: () => void
  onCreate: (room: Omit<Room, 'id'>) => void
}

export const CreateRoomModal = ({
  onClose,
  onCreate,
}: CreateRoomModalProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateRoomFormValues>({
    resolver: yupResolver(createRoomSchema),
    defaultValues: {
      roomNumber: '',
    },
  })

  const onSubmit = (values: CreateRoomFormValues) => {
    onCreate({
      roomNumber: values.roomNumber,
      floor: values.floor,
      status: 'Available',
      basePricePerNight: values.basePricePerNight,
    })
    onClose()
  }

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-10 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
    >
      <form
        className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-xl"
        onSubmit={handleSubmit(onSubmit)}
      >
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tạo phòng mới</h2>
          <p className="mt-1 text-sm text-slate-500">
            Nhập thông tin phòng để thêm vào sơ đồ.
          </p>
        </div>

        <div className="space-y-4">
          <FormField
            error={errors.roomNumber?.message}
            label="Số phòng"
            registration={register('roomNumber')}
            type="text"
          />
          <FormField
            error={errors.floor?.message}
            label="Tầng"
            registration={register('floor', {
              setValueAs: (value) => (value === '' ? undefined : Number(value)),
            })}
            type="number"
          />
          <FormField
            error={errors.basePricePerNight?.message}
            label="Giá cơ bản / đêm"
            registration={register('basePricePerNight', {
              setValueAs: (value) => (value === '' ? undefined : Number(value)),
            })}
            type="number"
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
            onClick={onClose}
            type="button"
          >
            Hủy
          </button>
          <button
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            Lưu phòng
          </button>
        </div>
      </form>
    </div>
  )
}

interface FormFieldProps {
  error?: string
  label: string
  registration: UseFormRegisterReturn
  type: 'number' | 'text'
}

const FormField = ({ error, label, registration, type }: FormFieldProps) => (
  <label className="block text-sm font-semibold text-slate-700">
    {label}
    <input
      className={`mt-1 w-full rounded-lg border px-3 py-2 font-normal outline-none transition focus:ring-2 focus:ring-indigo-100 ${
        error
          ? 'border-red-400 focus:border-red-500'
          : 'border-slate-300 focus:border-indigo-500'
      }`}
      type={type}
      {...registration}
    />
    {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
  </label>
)

