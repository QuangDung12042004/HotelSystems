using AsaPms.BackendTests.Fakes;
using FluentValidation;
using Hotel.Application;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Application.Features.Auth.Commands;
using Hotel.Application.Features.Bookings.Commands;
using Hotel.Application.Features.Bookings.Queries;
using Hotel.Application.Features.Rooms.Commands;
using Hotel.Application.Features.Users.Commands;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using Hotel.Infrastructure.Authentication;
using MediatR;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace AsaPms.BackendTests.Suites;

public static class HotelApplicationTests
{
    private const string TestSecretKey = "K9#mP2$vX7@nL4!qR8&zT5wB3!cH6@dF";

    private static (ServiceProvider Provider, ISender Sender, InMemoryUnitOfWork Uow) CreateHost()
    {
        var uow = new InMemoryUnitOfWork();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["JwtSettings:SecretKey"] = TestSecretKey,
                ["JwtSettings:Issuer"] = "ASA_PMS_Hotel",
                ["JwtSettings:Audience"] = "ASA_PMS_Clients",
                ["JwtSettings:ExpirationMinutes"] = "120"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddApplication();
        services.AddSingleton<IConfiguration>(config);
        services.AddSingleton<IUnitOfWork>(uow);
        services.AddSingleton<IBookingReadRepository>(new InMemoryBookingReadRepository(uow));
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();

        var provider = services.BuildServiceProvider();
        return (provider, provider.GetRequiredService<ISender>(), uow);
    }

    public static Task RegisterAsync(TestSuiteRunner.TestContext t)
    {
        t.TestAsync("Auth: RegisterUserCommand hashes password, LoginUserCommand returns valid JWT", async () =>
        {
            var (provider, sender, uow) = CreateHost();
            using (provider)
            {
                Guid userId = await sender.Send(new RegisterUserCommand("reception01", "123456", "Trần Mai", "Receptionist"));
                Assert.True(userId != Guid.Empty);

                var loginResult = await sender.Send(new LoginUserCommand("reception01", "123456"));
                Assert.Equal(userId, loginResult.UserId);
                Assert.Equal("Receptionist", loginResult.Role);
                Assert.True(!string.IsNullOrWhiteSpace(loginResult.AccessToken));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new RegisterUserCommand("reception01", "123456", "Trùng Tên", "Cashier")),
                    "đã tồn tại");

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new LoginUserCommand("reception01", "wrongpass")),
                    "không đúng");

                // Khóa tài khoản và kiểm tra chặn đăng nhập
                await sender.Send(new ToggleUserActiveCommand(userId, Guid.NewGuid(), false));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new LoginUserCommand("reception01", "123456")),
                    "vô hiệu hóa");
            }
        });

        t.TestAsync("Users: ToggleUserActiveCommand blocks self-deactivation", async () =>
        {
            var (provider, sender, _) = CreateHost();
            using (provider)
            {
                Guid adminId = await sender.Send(new RegisterUserCommand("admin01", "123456", "Admin", "Admin"));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new ToggleUserActiveCommand(adminId, adminId, false)),
                    "tự vô hiệu hóa");
            }
        });

        t.TestAsync("Rooms & RoomTypes: Create, Update, Maintenance & Safe Delete", async () =>
        {
            var (provider, sender, uow) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe Forest", 2, 1500000m));
                await sender.Send(new UpdateRoomTypeCommand(rtId, "Deluxe Forest Suite", 3, 1800000m));

                var updatedRt = await uow.RoomTypes.GetByIdAsync(rtId);
                Assert.Equal("Deluxe Forest Suite", updatedRt?.Name);
                Assert.Equal(3, updatedRt?.MaxOccupancy);

                // FluentValidation chặn tầng 0 và giá âm
                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CreateRoomCommand("101", 0, rtId, 1500000m)));
                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CreateRoomCommand("101", 1, rtId, -100m)));

                Guid roomId = await sender.Send(new CreateRoomCommand("101", 1, rtId, 1500000m));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CreateRoomCommand("101", 1, rtId, 1500000m)),
                    "đã tồn tại");

                await sender.Send(new UpdateRoomCommand(roomId, rtId, 2, 1650000m));
                await sender.Send(new ToggleRoomMaintenanceCommand(roomId, true));
                var room = await uow.Rooms.GetByIdAsync(roomId);
                Assert.Equal(RoomStatus.Maintenance, room!.Status);

                await sender.Send(new ToggleRoomMaintenanceCommand(roomId, false));
                Assert.Equal(RoomStatus.Available, room.Status);

                await sender.Send(new DeleteRoomCommand(roomId));
                Assert.Null(await uow.Rooms.GetByIdAsync(roomId));
            }
        });

        t.TestAsync("Bookings Validation: rejects invalid VN phone, past check-in date (UTC+7), or checkOut <= checkIn", async () =>
        {
            var (provider, sender, _) = CreateHost();
            using (provider)
            {
                DateTime vnToday = DateTime.UtcNow.AddHours(7).Date;

                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CreateBookingCommand(Guid.NewGuid(), "Khách", "abc123", vnToday, vnToday.AddDays(1))));

                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CreateBookingCommand(Guid.NewGuid(), "Khách", "0909123456", vnToday.AddDays(-1), vnToday.AddDays(1))));

                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CreateBookingCommand(Guid.NewGuid(), "Khách", "0909123456", vnToday.AddDays(1), vnToday.AddDays(1))));
            }
        });

        t.TestAsync("Bookings E2E Command Flow: Create -> Overlap Guard -> ExtendHold -> CheckIn -> CheckOut -> Clean", async () =>
        {
            var (provider, sender, uow) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("sut", "VIP Sanctuary", 4, 2500000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("201", 2, rtId, 2500000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date;
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = await sender.Send(new CreateBookingCommand(roomId, "Phạm Minh Khang", "0912345678", checkIn, checkOut));
                Assert.Equal(1, uow.BeginTxCount);
                Assert.Equal(1, uow.CommitTxCount);

                // Trùng lịch đặt -> phải từ chối và rollback
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CreateBookingCommand(roomId, "Khách Khác", "0987654321", checkIn.AddDays(1), checkOut.AddDays(1))),
                    "đã có người đặt");
                Assert.Equal(1, uow.RollbackTxCount);

                // Không cho xóa phòng đang có booking tương lai
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new DeleteRoomCommand(roomId)),
                    "đơn đặt trước");

                // Gia hạn giữ phòng
                await sender.Send(new ExtendBookingHoldCommand(bookingId, 45, "Khách báo trễ chuyến bay"));
                var booking = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.Equal(45, booking!.HoldExtensionMinutes);

                // Check-in -> Chặn hủy đơn -> Check-out với phụ thu POS -> Dọn phòng
                await sender.Send(new CheckInBookingCommand(bookingId));
                var room = await uow.Rooms.GetByIdAsync(roomId);
                Assert.Equal(RoomStatus.Occupied, room!.Status);
                Assert.Equal(BookingStatus.CheckedIn, booking.Status);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelBookingCommand(bookingId)),
                    "đã nhận phòng");

                await sender.Send(new CheckOutBookingCommand(bookingId, 320000m));
                Assert.Equal(RoomStatus.Dirty, room.Status);
                Assert.Equal(BookingStatus.CheckedOut, booking.Status);
                Assert.Equal(5320000m, booking.TotalAmount);

                await sender.Send(new MarkRoomCleanedCommand(roomId));
                Assert.Equal(RoomStatus.Available, room.Status);
            }
        });

        t.TestAsync("Bookings: CancelBookingCommand cancels Confirmed booking and frees room schedule", async () =>
        {
            var (provider, sender, uow) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe", 2, 1200000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("105", 1, rtId, 1200000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(2);
                DateTime checkOut = checkIn.AddDays(2);

                Guid b1 = await sender.Send(new CreateBookingCommand(roomId, "Khách Hủy", "0901112223", checkIn, checkOut));
                await sender.Send(new CancelBookingCommand(b1));

                var cancelled = await uow.Bookings.GetByIdAsync(b1);
                Assert.Equal(BookingStatus.Cancelled, cancelled!.Status);

                // Sau khi hủy, khách mới đặt lại đúng khoảng ngày đó phải thành công
                Guid b2 = await sender.Send(new CreateBookingCommand(roomId, "Khách Mới", "0903334445", checkIn, checkOut));
                Assert.True(b2 != Guid.Empty);
            }
        });

        t.TestAsync("Bookings: LookupPublicBookingQuery matches BookingCode/UUID and normalizes phone safely", async () =>
        {
            var (provider, sender, uow) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("sut", "VIP Sanctuary", 4, 2500000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("301", 3, rtId, 2500000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(1);
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = await sender.Send(new CreateBookingCommand(roomId, "Trần Thảo Vy", "0909888777", checkIn, checkOut));
                var saved = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.True(saved is not null);

                // Tra cứu theo BookingCode + định dạng +84
                var byCode = await sender.Send(new LookupPublicBookingQuery(saved!.BookingCode.ToLowerInvariant(), "+84 909-888-777"));
                Assert.True(byCode is not null);
                Assert.Equal(bookingId, byCode!.Id);
                Assert.Equal("301", byCode.RoomNumber);
                Assert.Equal("******8777", byCode.MaskedPhone);

                // Tra cứu theo GUID
                var byGuid = await sender.Send(new LookupPublicBookingQuery(bookingId.ToString(), "0909888777"));
                Assert.True(byGuid is not null);
                Assert.Equal(saved.BookingCode, byGuid!.BookingCode);

                // Sai số điện thoại -> trả null
                var wrongPhone = await sender.Send(new LookupPublicBookingQuery(saved.BookingCode, "0901111111"));
                Assert.True(wrongPhone is null);

                // Thiếu mã đặt phòng -> DomainException
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new LookupPublicBookingQuery("", "0909888777")),
                    "mã đặt phòng");
            }
        });

        t.TestAsync("Bookings: CancelPublicBookingCommand cancels Confirmed/Pending bookings with matching code + phone and enforces guards", async () =>
        {
            var (provider, sender, uow) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe Forest", 2, 1800000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("302", 3, rtId, 1800000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(1);
                DateTime checkOut = checkIn.AddDays(2);

                // 1. Hủy đơn Confirmed với mã chữ thường + số điện thoại chuẩn +84
                Guid bookingId = await sender.Send(new CreateBookingCommand(roomId, "Lê Quang Huy", "0905123456", checkIn, checkOut));
                var saved = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.True(saved is not null);

                // Thiếu thông tin -> DomainException
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand("", "0905123456")),
                    "mã đặt phòng");
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(saved!.BookingCode, "   ")),
                    "số điện thoại");

                // Sai mã hoặc sai số điện thoại -> trả null (để API trả 404 chung)
                var unknownCode = await sender.Send(new CancelPublicBookingCommand("BK-99999999-XXXX", "0905123456"));
                Assert.Null(unknownCode);
                var wrongPhone = await sender.Send(new CancelPublicBookingCommand(saved!.BookingCode, "0909999999"));
                Assert.Null(wrongPhone);

                // Hủy thành công đơn Confirmed
                var cancelledDto = await sender.Send(new CancelPublicBookingCommand(saved.BookingCode.ToLowerInvariant(), "+84 905-123-456"));
                Assert.True(cancelledDto is not null);
                Assert.Equal(BookingStatus.Cancelled, cancelledDto!.Status);
                Assert.Equal("302", cancelledDto.RoomNumber);
                Assert.Equal("******3456", cancelledDto.MaskedPhone);
                Assert.Equal(BookingStatus.Cancelled, (await uow.Bookings.GetByIdAsync(bookingId))!.Status);

                // Hủy lại đơn đã hủy -> DomainException
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(saved.BookingCode, "0905123456")),
                    "đã được hủy");

                // 2. Hủy đơn Pending thành công và giải phóng lịch phòng
                Guid pendingId = await sender.Send(new CreateBookingCommand(roomId, "Nguyễn Bảo Ngọc", "0911222333", checkIn, checkOut));
                var pendingBooking = await uow.Bookings.GetByIdAsync(pendingId);
                typeof(Booking).GetProperty(nameof(Booking.Status))!.SetValue(pendingBooking, BookingStatus.Pending);

                var pendingCancelled = await sender.Send(new CancelPublicBookingCommand(pendingId.ToString(), "0911222333"));
                Assert.True(pendingCancelled is not null);
                Assert.Equal(BookingStatus.Cancelled, pendingCancelled!.Status);

                // 3. Chặn hủy đơn đã CheckIn và CheckedOut
                Guid checkedInId = await sender.Send(new CreateBookingCommand(roomId, "Đặng Gia Bảo", "0988777666", checkIn, checkOut));
                var checkedInBooking = await uow.Bookings.GetByIdAsync(checkedInId);
                await sender.Send(new CheckInBookingCommand(checkedInId));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(checkedInBooking!.BookingCode, "0988777666")),
                    "nhận phòng");

                await sender.Send(new CheckOutBookingCommand(checkedInId, 0m));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(checkedInBooking!.BookingCode, "0988777666")),
                    "trả phòng");
            }
        });

        return Task.CompletedTask;
    }

    private sealed class InMemoryBookingReadRepository : IBookingReadRepository
    {
        private readonly InMemoryUnitOfWork _uow;

        public InMemoryBookingReadRepository(InMemoryUnitOfWork uow)
        {
            _uow = uow;
        }

        public async Task<IReadOnlyList<BookingSummaryDto>> GetBookingsAsync(
            int? status,
            string? keyword,
            CancellationToken cancellationToken = default)
        {
            var bookings = await _uow.Bookings.GetAllAsync(cancellationToken);
            return bookings.Select(b => new BookingSummaryDto
            {
                Id = b.Id,
                BookingCode = b.BookingCode,
                RoomId = b.RoomId,
                GuestName = b.GuestName,
                GuestPhone = b.GuestPhone,
                CheckInDate = b.CheckInDate,
                CheckOutDate = b.CheckOutDate,
                PricePerNight = b.PricePerNight,
                PosCharges = b.PosCharges,
                TotalAmount = b.TotalAmount,
                Status = b.Status,
                CreatedAt = b.CreatedAt,
                CheckInDeadlineUtc = b.CheckInDeadlineUtc,
                HoldExtensionMinutes = b.HoldExtensionMinutes,
                HoldNote = b.HoldNote
            }).ToList();
        }

        public async Task<PublicBookingLookupDto?> LookupPublicBookingAsync(
            string bookingCodeOrId,
            string guestPhone,
            CancellationToken cancellationToken = default)
        {
            string normalizedCode = bookingCodeOrId.Trim();
            string normalizedPhone = NormalizePhone(guestPhone);
            var bookings = await _uow.Bookings.GetAllAsync(cancellationToken);
            bool hasGuid = Guid.TryParse(normalizedCode, out Guid parsedId);

            var matched = bookings.FirstOrDefault(b =>
                ((hasGuid && b.Id == parsedId) ||
                 b.BookingCode.Equals(normalizedCode, StringComparison.OrdinalIgnoreCase)) &&
                NormalizePhone(b.GuestPhone) == normalizedPhone);

            if (matched is null) return null;

            var room = await _uow.Rooms.GetByIdAsync(matched.RoomId, cancellationToken);
            var roomType = room is null ? null : await _uow.RoomTypes.GetByIdAsync(room.RoomTypeId, cancellationToken);
            string trimmedPhone = matched.GuestPhone.Trim();
            string masked = trimmedPhone.Length <= 4
                ? "****"
                : new string('*', trimmedPhone.Length - 4) + trimmedPhone[^4..];

            return new PublicBookingLookupDto
            {
                Id = matched.Id,
                BookingCode = matched.BookingCode,
                RoomNumber = room?.RoomNumber ?? string.Empty,
                RoomTypeName = roomType?.Name ?? string.Empty,
                GuestName = matched.GuestName,
                MaskedPhone = masked,
                CheckInDate = matched.CheckInDate,
                CheckOutDate = matched.CheckOutDate,
                PricePerNight = matched.PricePerNight,
                PosCharges = matched.PosCharges,
                TotalAmount = matched.TotalAmount,
                Status = matched.Status,
                CreatedAt = matched.CreatedAt,
                CheckInDeadlineUtc = matched.CheckInDeadlineUtc,
                HoldExtensionMinutes = matched.HoldExtensionMinutes,
                HoldNote = matched.HoldNote
            };
        }

        private static string NormalizePhone(string phone)
        {
            var digits = new string(phone.Where(char.IsDigit).ToArray());
            return digits.StartsWith("84") && digits.Length >= 10
                ? "0" + digits[2..]
                : digits;
        }
    }
}
