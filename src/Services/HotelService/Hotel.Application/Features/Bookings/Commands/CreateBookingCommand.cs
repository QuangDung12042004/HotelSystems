using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CreateBookingResultDto(
        Guid Id,
        string BookingCode,
        decimal TotalAmount,
        BookingStatus Status);

    public record CreateBookingCommand(
        Guid RoomId,
        string GuestName,
        string GuestPhone,
        DateTime CheckInDate,
        DateTime CheckOutDate,
        string? GuestEmail = null,
        int Adults = 1,
        int Children = 0,
        string? SpecialRequests = null,
        bool IsPublicOnlineBooking = false) : IRequest<CreateBookingResultDto>;

    internal sealed class CreateBookingCommandHandler : IRequestHandler<CreateBookingCommand, CreateBookingResultDto>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IClock _clock;
        private readonly IBookingNotificationService? _notificationService;

        public CreateBookingCommandHandler(
            IUnitOfWork unitOfWork,
            IClock clock,
            IBookingNotificationService? notificationService = null)
        {
            _unitOfWork = unitOfWork;
            _clock = clock;
            _notificationService = notificationService;
        }

        public async Task<CreateBookingResultDto> Handle(CreateBookingCommand request, CancellationToken cancellationToken)
        {
            DateTime normalizedCheckIn = DateTime.SpecifyKind(request.CheckInDate.Date, DateTimeKind.Utc);
            DateTime normalizedCheckOut = DateTime.SpecifyKind(request.CheckOutDate.Date, DateTimeKind.Utc);

            await _unitOfWork.BeginTransactionAsync(cancellationToken);
            try
            {
                // 1. Khóa bi quan dòng Room bên trong Transaction trước khi đọc trạng thái và kiểm tra trùng lịch
                await _unitOfWork.Bookings.LockRoomsForBookingAsync([request.RoomId], cancellationToken);

                var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
                    ?? throw new DomainException("Phòng được chọn không tồn tại.");

                if (room.Status == RoomStatus.Maintenance)
                {
                    throw new DomainException($"Phòng {room.RoomNumber} đang trong quá trình bảo trì, không nhận đặt phòng.");
                }

                // Kiểm tra sức chứa tối đa của hạng phòng
                var roomType = await _unitOfWork.RoomTypes.GetByIdAsync(room.RoomTypeId, cancellationToken);
                int totalGuests = request.Adults + request.Children;
                if (roomType is not null && roomType.MaxOccupancy > 0 && totalGuests > roomType.MaxOccupancy)
                {
                    throw new DomainException(
                        $"Tổng số khách ({totalGuests}) vượt quá sức chứa tối đa ({roomType.MaxOccupancy} khách) của hạng phòng {roomType.Name}.");
                }

                // 2. Kiểm tra trùng lịch đặt phòng (Overlapping)
                bool hasOverlap = await _unitOfWork.Bookings.HasOverlappingBookingAsync(
                    request.RoomId,
                    normalizedCheckIn,
                    normalizedCheckOut,
                    cancellationToken);

                if (hasOverlap)
                {
                    throw new DomainException(
                        $"Phòng {room.RoomNumber} đã có người đặt trong khoảng từ {normalizedCheckIn:dd/MM/yyyy} đến {normalizedCheckOut:dd/MM/yyyy}.");
                }

                // 3. Tự động nhận diện hoặc khởi tạo hồ sơ khách hàng (Guest CRM Upsert theo SĐT)
                var guest = await _unitOfWork.Guests.GetByPhoneAsync(request.GuestPhone, cancellationToken);
                if (guest is null)
                {
                    guest = new Guest(
                        fullName: request.GuestName,
                        phone: request.GuestPhone,
                        email: request.GuestEmail);
                    await _unitOfWork.Guests.AddAsync(guest, cancellationToken);
                }
                else
                {
                    guest.SyncContactFromBooking(request.GuestName, request.GuestEmail);
                }

                // 4. Tạo Booking: khách đặt online bắt đầu ở trạng thái Pending (giữ chỗ 60 phút), lễ tân tạo tại quầy -> Confirmed
                BookingStatus initialStatus = request.IsPublicOnlineBooking
                    ? BookingStatus.Pending
                    : BookingStatus.Confirmed;

                var booking = new Booking(
                    request.RoomId,
                    request.GuestName,
                    request.GuestPhone,
                    normalizedCheckIn,
                    normalizedCheckOut,
                    room.BasePricePerNight,
                    request.Adults,
                    request.Children,
                    request.SpecialRequests,
                    guest.Id,
                    _clock.UtcNow,
                    initialStatus);

                if (guest.IsVip)
                {
                    booking.ApplyVipBenefits(10m, 3);
                }

                await _unitOfWork.Bookings.AddAsync(booking, cancellationToken);
                await _unitOfWork.SaveChangesAsync(cancellationToken);
                await _unitOfWork.CommitTransactionAsync(cancellationToken);

                // Gửi email xác nhận đặt phòng bất đồng bộ (nếu khách có email)
                if (_notificationService is not null && !string.IsNullOrWhiteSpace(guest.Email))
                {
                    await _notificationService.QueueBookingConfirmationAsync(
                        guest.Email,
                        booking,
                        room.RoomNumber,
                        roomType?.Name ?? string.Empty,
                        cancellationToken);
                }

                return new CreateBookingResultDto(booking.Id, booking.BookingCode, booking.TotalAmount, booking.Status);
            }
            catch
            {
                await _unitOfWork.RollbackTransactionAsync(cancellationToken);
                throw;
            }
        }
    }
}
