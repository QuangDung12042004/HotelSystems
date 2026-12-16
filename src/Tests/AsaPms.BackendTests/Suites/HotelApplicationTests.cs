using AsaPms.BackendTests.Fakes;
using FluentValidation;
using Hotel.Application;
using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Application.Features.Audit.Queries;
using Hotel.Application.Features.Auth.Commands;
using Hotel.Application.Features.Bookings.Commands;
using Hotel.Application.Features.Bookings.Queries;
using Hotel.Application.Features.Guests.Commands;
using Hotel.Application.Features.Guests.Queries;
using Hotel.Application.Features.Promos.Commands;
using Hotel.Application.Features.Promos.Queries;
using Hotel.Application.Features.Rooms.Commands;
using Hotel.Application.Features.Users.Commands;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using Hotel.Infrastructure.Authentication;
using Hotel.Infrastructure.Notifications;
using MediatR;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace AsaPms.BackendTests.Suites;

public static class HotelApplicationTests
{
    private const string TestSecretKey = "K9#mP2$vX7@nL4!qR8&zT5wB3!cH6@dF";

    private static (ServiceProvider Provider, ISender Sender, InMemoryUnitOfWork Uow, InMemoryEmailService Email, FakeClock Clock) CreateHostWithClock(DateTime? initialUtcNow = null)
    {
        var uow = new InMemoryUnitOfWork();
        var email = new InMemoryEmailService();
        var clock = new FakeClock(initialUtcNow);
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
        services.AddSingleton<IClock>(clock);
        services.AddSingleton<IUnitOfWork>(uow);
        services.AddSingleton<IEmailService>(email);
        services.AddSingleton<IBookingNotificationService>(new BookingNotificationService(email, clock));
        services.AddSingleton<IBookingReadRepository>(new InMemoryBookingReadRepository(uow));
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddSingleton<IWebhookIdempotencyStore, InMemoryWebhookIdempotencyStore>();

        var provider = services.BuildServiceProvider();
        return (provider, provider.GetRequiredService<ISender>(), uow, email, clock);
    }

    private static (ServiceProvider Provider, ISender Sender, InMemoryUnitOfWork Uow, InMemoryEmailService Email) CreateHost()
    {
        var (provider, sender, uow, email, _) = CreateHostWithClock();
        return (provider, sender, uow, email);
    }

    public static Task RegisterAsync(TestSuiteRunner.TestContext t)
    {
        t.TestAsync("Auth: RegisterUserCommand hashes password, LoginUserCommand returns valid JWT", async () =>
        {
            var (provider, sender, uow, _) = CreateHost();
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

                await sender.Send(new ToggleUserActiveCommand(userId, Guid.NewGuid(), false));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new LoginUserCommand("reception01", "123456")),
                    "vô hiệu hóa");
            }
        });

        t.TestAsync("Users: ToggleUserActiveCommand blocks self-deactivation", async () =>
        {
            var (provider, sender, _, _) = CreateHost();
            using (provider)
            {
                Guid adminId = await sender.Send(new RegisterUserCommand("admin01", "123456", "Admin", "Admin"));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new ToggleUserActiveCommand(adminId, adminId, false)),
                    "tự vô hiệu hóa");
            }
        });

        t.TestAsync("Rooms & RoomTypes: Create, Update, Maintenance (Finish -> Dirty -> Clean) & Safe Delete", async () =>
        {
            var (provider, sender, uow, _) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe Forest", 2, 1500000m));
                await sender.Send(new UpdateRoomTypeCommand(rtId, "Deluxe Forest Suite", 3, 1800000m));

                var updatedRt = await uow.RoomTypes.GetByIdAsync(rtId);
                Assert.Equal("Deluxe Forest Suite", updatedRt?.Name);
                Assert.Equal(3, updatedRt?.MaxOccupancy);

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

                // Kết thúc bảo trì -> chuyển Dirty chờ buồng phòng kiểm tra vệ sinh
                await sender.Send(new ToggleRoomMaintenanceCommand(roomId, false));
                Assert.Equal(RoomStatus.Dirty, room.Status);

                await sender.Send(new MarkRoomCleanedCommand(roomId));
                Assert.Equal(RoomStatus.Available, room.Status);

                await sender.Send(new DeleteRoomCommand(roomId));
                Assert.Null(await uow.Rooms.GetByIdAsync(roomId));
            }
        });

        t.TestAsync("Bookings Validation: rejects invalid VN phone, past check-in date (UTC+7), or checkOut <= checkIn", async () =>
        {
            var (provider, sender, _, _) = CreateHost();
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

        t.TestAsync("Bookings E2E Command Flow: Create -> Overlap Guard -> ExtendHold -> CheckIn -> Unpaid CheckOut Guard -> Paid CheckOut -> Clean", async () =>
        {
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 7, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("sut", "VIP Sanctuary", 4, 2500000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("201", 2, rtId, 2500000m));
                DateTime checkIn = clock.HotelToday;
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = (await sender.Send(new CreateBookingCommand(roomId, "Phạm Minh Khang", "0912345678", checkIn, checkOut))).Id;
                Assert.Equal(1, uow.BeginTxCount);
                Assert.Equal(1, uow.CommitTxCount);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CreateBookingCommand(roomId, "Khách Khác", "0987654321", checkIn.AddDays(1), checkOut.AddDays(1))),
                    "đã có người đặt");
                Assert.Equal(1, uow.RollbackTxCount);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new DeleteRoomCommand(roomId)),
                    "đơn đặt trước");

                await sender.Send(new ExtendBookingHoldCommand(bookingId, 45, "Khách báo trễ chuyến bay"));
                var booking = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.Equal(45, booking!.HoldExtensionMinutes);

                await sender.Send(new CheckInBookingCommand(bookingId));
                var room = await uow.Rooms.GetByIdAsync(roomId);
                Assert.Equal(RoomStatus.Occupied, room!.Status);
                Assert.Equal(BookingStatus.CheckedIn, booking.Status);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelBookingCommand(bookingId)),
                    "đã nhận phòng");

                // Chặn Check-out khi chưa chọn phương thức tất toán (còn dư nợ)
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CheckOutBookingCommand(bookingId, 320000m)),
                    "chưa thanh toán");

                // Lễ tân không được bật AllowUnpaidCheckOut
                await Assert.ThrowsAsync<UnauthorizedAccessException>(
                    () => sender.Send(new CheckOutBookingCommand(bookingId, 0m, null, "letan", null, AllowUnpaidCheckOut: true, RecordedByRole: "Receptionist")),
                    "Quản lý hoặc Admin");

                // Tất toán bằng Tiền mặt + phụ thu 320k -> thành công
                await sender.Send(new CheckOutBookingCommand(bookingId, 320000m, PaymentMethod.Cash, "letan"));
                Assert.Equal(RoomStatus.Dirty, room.Status);
                Assert.Equal(BookingStatus.CheckedOut, booking.Status);
                Assert.Equal(5320000m, booking.TotalAmount);
                Assert.Equal(0m, booking.BalanceDue);

                await sender.Send(new MarkRoomCleanedCommand(roomId));
                Assert.Equal(RoomStatus.Available, room.Status);
            }
        });

        t.TestAsync("Bookings: CancelBookingCommand cancels Confirmed booking and frees room schedule", async () =>
        {
            var (provider, sender, uow, _) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe", 2, 1200000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("105", 1, rtId, 1200000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(2);
                DateTime checkOut = checkIn.AddDays(2);

                Guid b1 = (await sender.Send(new CreateBookingCommand(roomId, "Khách Hủy", "0901112223", checkIn, checkOut))).Id;
                await sender.Send(new CancelBookingCommand(b1));

                var cancelled = await uow.Bookings.GetByIdAsync(b1);
                Assert.Equal(BookingStatus.Cancelled, cancelled!.Status);

                Guid b2 = (await sender.Send(new CreateBookingCommand(roomId, "Khách Mới", "0903334445", checkIn, checkOut))).Id;
                Assert.True(b2 != Guid.Empty);
            }
        });

        t.TestAsync("Bookings: LookupPublicBookingQuery matches BookingCode/UUID and normalizes phone safely", async () =>
        {
            var (provider, sender, uow, _) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("sut", "VIP Sanctuary", 4, 2500000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("301", 3, rtId, 2500000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(1);
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = (await sender.Send(new CreateBookingCommand(roomId, "Trần Thảo Vy", "0909888777", checkIn, checkOut))).Id;
                var saved = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.True(saved is not null);

                var byCode = await sender.Send(new LookupPublicBookingQuery(saved!.BookingCode.ToLowerInvariant(), "+84 909-888-777"));
                Assert.True(byCode is not null);
                Assert.Equal(bookingId, byCode!.Id);
                Assert.Equal("301", byCode.RoomNumber);
                Assert.Equal("******8777", byCode.MaskedPhone);

                var byGuid = await sender.Send(new LookupPublicBookingQuery(bookingId.ToString(), "0909888777"));
                Assert.True(byGuid is not null);
                Assert.Equal(saved.BookingCode, byGuid!.BookingCode);

                var wrongPhone = await sender.Send(new LookupPublicBookingQuery(saved.BookingCode, "0901111111"));
                Assert.True(wrongPhone is null);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new LookupPublicBookingQuery("", "0909888777")),
                    "mã đặt phòng");
            }
        });

        t.TestAsync("Bookings: CancelPublicBookingCommand cancels unpaid Confirmed/Pending bookings & blocks Paid/PendingDeposit/CheckedIn/CheckedOut", async () =>
        {
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 7, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe Forest", 2, 1800000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("302", 3, rtId, 1800000m));
                DateTime checkIn = clock.HotelToday;
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = (await sender.Send(new CreateBookingCommand(roomId, "Lê Quang Huy", "0905123456", checkIn, checkOut))).Id;
                var saved = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.True(saved is not null);

                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CancelPublicBookingCommand("", "0905123456")));
                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CancelPublicBookingCommand(saved!.BookingCode, "   ")));

                Assert.Null(await sender.Send(new CancelPublicBookingCommand("BK-99999999-XXXX", "0905123456")));
                Assert.Null(await sender.Send(new CancelPublicBookingCommand(saved!.BookingCode, "0909999999")));

                var cancelledDto = await sender.Send(new CancelPublicBookingCommand(saved.BookingCode.ToLowerInvariant(), "+84 905-123-456"));
                Assert.True(cancelledDto is not null);
                Assert.Equal(BookingStatus.Cancelled, cancelledDto!.Status);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(saved.BookingCode, "0905123456")),
                    "đã được hủy");

                // Đơn Pending online chưa cọc -> tự hủy được
                var pendingRes = await sender.Send(new CreateBookingCommand(roomId, "Nguyễn Bảo Ngọc", "0911222333", checkIn, checkOut, IsPublicOnlineBooking: true));
                Assert.Equal(BookingStatus.Pending, pendingRes.Status);
                var pendingCancelled = await sender.Send(new CancelPublicBookingCommand(pendingRes.Id.ToString(), "0911222333"));
                Assert.Equal(BookingStatus.Cancelled, pendingCancelled!.Status);

                // Đơn đã khai báo cọc PendingVerification -> CHẶN tự hủy online để tránh mồ côi tiền
                var depRes = await sender.Send(new CreateBookingCommand(roomId, "Khách Đã Báo Cọc", "0911222444", checkIn, checkOut, IsPublicOnlineBooking: true));
                await sender.Send(new SubmitPublicDepositCommand(depRes.BookingCode, "0911222444", 500_000m, PaymentMethod.VietQr, "FT-PENDING"));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(depRes.BookingCode, "0911222444")),
                    "chờ xác minh");
                await sender.Send(new CancelBookingCommand(depRes.Id));

                // Chặn tự hủy đơn đã CheckIn và CheckedOut
                Guid checkedInId = (await sender.Send(new CreateBookingCommand(roomId, "Đặng Gia Bảo", "0988777666", checkIn, checkOut))).Id;
                var checkedInBooking = await uow.Bookings.GetByIdAsync(checkedInId);
                await sender.Send(new CheckInBookingCommand(checkedInId));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(checkedInBooking!.BookingCode, "0988777666")),
                    "nhận phòng");

                await sender.Send(new CheckOutBookingCommand(checkedInId, 0m, PaymentMethod.Cash, "letan"));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CancelPublicBookingCommand(checkedInBooking!.BookingCode, "0988777666")),
                    "trả phòng");
            }
        });

        t.TestAsync("Guest CRM E2E: Auto-upsert on Booking, Occupancy guard, CheckIn CCCD guard, Search & Stay History", async () =>
        {
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 7, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe Sanctuary", 3, 2000000m));
                Guid room1 = await sender.Send(new CreateRoomCommand("401", 4, rtId, 2000000m));
                Guid room2 = await sender.Send(new CreateRoomCommand("402", 4, rtId, 2000000m));
                DateTime checkIn = clock.HotelToday;
                DateTime checkOut = checkIn.AddDays(2);

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CreateBookingCommand(room1, "Đoàn Đông", "0901234567", checkIn, checkOut, Adults: 3, Children: 1)),
                    "vượt quá sức chứa");

                Guid b1Id = (await sender.Send(new CreateBookingCommand(
                    room1,
                    "Võ Hoàng Yến",
                    "0908111222",
                    checkIn,
                    checkOut,
                    GuestEmail: "yen.vo@example.com",
                    Adults: 2,
                    Children: 1,
                    SpecialRequests: "Thêm nôi em bé"))).Id;

                var b1 = await uow.Bookings.GetByIdAsync(b1Id);
                Assert.NotNull(b1!.GuestId);

                await sender.Send(new CheckInBookingCommand(b1Id, IdentityType.Cccd, "079204009988", "VN"));
                await sender.Send(new CheckOutBookingCommand(b1Id, 150000m, PaymentMethod.Cash, "letan"));
                await sender.Send(new MarkRoomCleanedCommand(room1));

                Guid b2Id = (await sender.Send(new CreateBookingCommand(
                    room1,
                    "Võ Hoàng Yến",
                    "+84908111222",
                    checkIn.AddDays(5),
                    checkIn.AddDays(7),
                    Adults: 2))).Id;
                var b2 = await uow.Bookings.GetByIdAsync(b2Id);
                Assert.Equal(b1.GuestId, b2!.GuestId);

                Guid otherBookingId = (await sender.Send(new CreateBookingCommand(
                    room2,
                    "Lê Văn Tùng",
                    "0919888777",
                    checkIn,
                    checkOut))).Id;

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CheckInBookingCommand(otherBookingId, IdentityType.Cccd, "079204009988", "VN")),
                    "khách hàng khác");

                Guid guestId = b1.GuestId!.Value;
                await sender.Send(new UpdateGuestCommand(
                    guestId,
                    "Võ Hoàng Yến",
                    "0908111222",
                    "yen.vip@example.com",
                    IdentityType.Cccd,
                    "079204009988",
                    "VN",
                    new DateTime(1998, 5, 20),
                    IsVip: true,
                    Notes: "Khách VIP thích trà thảo mộc"));

                var searchByCccd = await sender.Send(new GetGuestsQuery("079204009988"));
                Assert.Equal(1, searchByCccd.Count);
                Assert.True(searchByCccd[0].IsVip);

                var detail = await sender.Send(new GetGuestDetailQuery(guestId));
                Assert.NotNull(detail);
                Assert.Equal(1, detail!.TotalStaysCount);
                Assert.Equal(4150000m, detail.TotalSpent);
                Assert.Equal(2, detail.Bookings.Count);
            }
        });

        t.TestAsync("Folio & Payments E2E: Deposit -> Minibar & Discount -> CheckOut Settlement -> BalanceDue = 0", async () =>
        {
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 7, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("sut", "Forest Suite", 2, 2000000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("501", 5, rtId, 2000000m));
                DateTime checkIn = clock.HotelToday;
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = (await sender.Send(new CreateBookingCommand(roomId, "Lý Hoàng Nam", "0933444555", checkIn, checkOut))).Id;

                Guid depositId = await sender.Send(new RecordPaymentCommand(
                    bookingId, 1500000m, PaymentMethod.VietQr, PaymentType.Deposit, "letan", "Cọc giữ phòng", "QR-001"));
                Assert.True(depositId != Guid.Empty);

                await sender.Send(new CheckInBookingCommand(bookingId, IdentityType.Cccd, "079200011122", "VN"));
                await sender.Send(new AddFolioItemCommand(bookingId, FolioItemType.Minibar, "Minibar đồ uống", 250000m, null, "letan", "Receptionist"));
                await Assert.ThrowsAsync<UnauthorizedAccessException>(
                    () => sender.Send(new AddFolioItemCommand(bookingId, FolioItemType.Discount, "Tự giảm giá", -100000m, null, "letan", "Receptionist")),
                    "Quản lý hoặc Admin");
                await Assert.ThrowsAsync<UnauthorizedAccessException>(
                    () => sender.Send(new AddFolioItemCommand(bookingId, FolioItemType.Adjustment, "Tự điều chỉnh âm", -50000m, null, "letan", "Receptionist")),
                    "Quản lý hoặc Admin");
                await sender.Send(new AddFolioItemCommand(bookingId, FolioItemType.Discount, "Giảm giá thành viên", -200000m, null, "manager", "Manager"));

                await sender.Send(new CheckOutBookingCommand(bookingId, 150000m, PaymentMethod.BankTransfer, "letan", "FT-999"));

                var folio = await sender.Send(new GetBookingFolioQuery(bookingId));
                Assert.NotNull(folio);
                Assert.Equal(4200000m, folio!.TotalAmount);
                Assert.Equal(4200000m, folio.PaidAmount);
                Assert.Equal(0m, folio.BalanceDue);
                Assert.Equal(4, folio.Items.Count);
                Assert.Equal(2, folio.Payments.Count);
            }
        });

        t.TestAsync("Stay Operations E2E (2.3): ChangeRoom -> ExtendStay + Overlap Guard -> EarlyCheckOut + Email Queue", async () =>
        {
            var (provider, sender, uow, email, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 7, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid dlxType = await sender.Send(new CreateRoomTypeCommand("dlx", "Deluxe", 2, 1000000m));
                Guid sutType = await sender.Send(new CreateRoomTypeCommand("sut", "Suite", 4, 1500000m));
                Guid room101 = await sender.Send(new CreateRoomCommand("101", 1, dlxType, 1000000m));
                Guid room201 = await sender.Send(new CreateRoomCommand("201", 2, sutType, 1500000m));

                DateTime checkIn = clock.HotelToday;
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = (await sender.Send(new CreateBookingCommand(
                    room101,
                    "Đỗ Minh Quân",
                    "0944555666",
                    checkIn,
                    checkOut,
                    GuestEmail: "quan.do@example.com"))).Id;

                Assert.Equal(1, email.SentEmails.Count);
                Assert.Contains("Xác nhận đặt phòng", email.SentEmails[0].Subject);

                await sender.Send(new CheckInBookingCommand(bookingId, IdentityType.Cccd, "079204112233", "VN"));

                await sender.Send(new ChangeRoomCommand(bookingId, room201, "Khách nâng hạng", true, "letan"));
                Assert.Equal(RoomStatus.Dirty, (await uow.Rooms.GetByIdAsync(room101))!.Status);
                Assert.Equal(RoomStatus.Occupied, (await uow.Rooms.GetByIdAsync(room201))!.Status);
                var afterMove = await uow.Bookings.GetByIdAsync(bookingId);
                Assert.Equal(room201, afterMove!.RoomId);
                Assert.Equal(3000000m, afterMove.TotalAmount);

                await sender.Send(new CreateBookingCommand(room201, "Khách Kế Tiếp", "0977888999", checkIn.AddDays(4), checkIn.AddDays(6)));
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new ExtendStayCommand(bookingId, checkIn.AddDays(5), "letan")),
                    "đặt nối tiếp");

                await sender.Send(new ExtendStayCommand(bookingId, checkIn.AddDays(4), "letan"));
                Assert.Equal(6000000m, (await uow.Bookings.GetByIdAsync(bookingId))!.TotalAmount);

                await sender.Send(new EarlyCheckOutCommand(
                    bookingId,
                    checkIn.AddDays(3),
                    PenaltyAmount: 200000m,
                    PaymentMethod: PaymentMethod.Cash,
                    RecordedBy: "letan"));

                var folio = await sender.Send(new GetBookingFolioQuery(bookingId));
                Assert.NotNull(folio);
                Assert.Equal(BookingStatus.CheckedOut, folio!.Status);
                Assert.Equal(4700000m, folio.TotalAmount);
                Assert.Equal(4700000m, folio.PaidAmount);
                Assert.Equal(0m, folio.BalanceDue);
                Assert.Equal(RoomStatus.Dirty, (await uow.Rooms.GetByIdAsync(room201))!.Status);

                Assert.Equal(2, email.SentEmails.Count);
                Assert.Contains("Biên lai thanh toán", email.SentEmails[1].Subject);
            }
        });

        t.TestAsync("Auth & Staff Admin E2E (2.4): RefreshToken Rotation, ChangePassword, ResetPassword, Role & Lockout Revoke", async () =>
        {
            var (provider, sender, _, _) = CreateHost();
            using (provider)
            {
                Guid adminId = await sender.Send(new RegisterUserCommand("boss01", "admin123", "Giám Đốc", "Admin"));
                Guid staffId = await sender.Send(new RegisterUserCommand("staff01", "pass123", "Nhân Viên A", "Receptionist"));

                var login = await sender.Send(new LoginUserCommand("staff01", "pass123"));
                Assert.True(!string.IsNullOrWhiteSpace(login.RefreshToken));

                var refreshed = await sender.Send(new RefreshTokenCommand(login.RefreshToken));
                Assert.True(!string.IsNullOrWhiteSpace(refreshed.AccessToken));
                Assert.True(refreshed.RefreshToken != login.RefreshToken);

                // Tái sử dụng token đã xoay vòng -> ném 401 và tự động thu hồi luôn token mới (Reuse Detection)
                await Assert.ThrowsAsync<UnauthorizedException>(
                    () => sender.Send(new RefreshTokenCommand(login.RefreshToken)),
                    "hết hạn");
                await Assert.ThrowsAsync<UnauthorizedException>(
                    () => sender.Send(new RefreshTokenCommand(refreshed.RefreshToken)),
                    "hết hạn");

                var freshLogin = await sender.Send(new LoginUserCommand("staff01", "pass123"));
                Assert.True(!string.IsNullOrWhiteSpace(freshLogin.RefreshToken));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new ChangePasswordCommand(staffId, "sai_mat_khau", "newpass123")),
                    "không chính xác");

                await sender.Send(new ChangePasswordCommand(staffId, "pass123", "newpass123"));
                await Assert.ThrowsAsync<UnauthorizedException>(
                    () => sender.Send(new RefreshTokenCommand(freshLogin.RefreshToken)),
                    "hết hạn");

                var reLogin = await sender.Send(new LoginUserCommand("staff01", "newpass123"));
                Assert.True(!string.IsNullOrWhiteSpace(reLogin.RefreshToken));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new UpdateUserRoleCommand(adminId, adminId, "Cashier")),
                    "tự thay đổi");

                await sender.Send(new UpdateUserRoleCommand(staffId, adminId, "Manager"));
                await sender.Send(new ResetUserPasswordCommand(staffId, "reset456"));

                var afterReset = await sender.Send(new LoginUserCommand("staff01", "reset456"));
                Assert.Equal("Manager", afterReset.Role);

                await sender.Send(new ToggleUserActiveCommand(staffId, adminId, false));
                await Assert.ThrowsAsync<UnauthorizedException>(
                    () => sender.Send(new RefreshTokenCommand(afterReset.RefreshToken)),
                    "hết hạn");
            }
        });

        t.TestAsync("Guest Account & Portal Auth E2E: Walk-in Link -> Login -> MyBookings -> Duplicate Guard", async () =>
        {
            var (provider, sender, _, _) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("gdn", "Garden Retreat", 2, 1200000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("101", 1, rtId, 1200000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(1);
                DateTime checkOut = checkIn.AddDays(2);

                Guid bookingId = (await sender.Send(new CreateBookingCommand(
                    roomId, "Nguyễn Thành An", "0912345678", checkIn, checkOut))).Id;

                var registered = await sender.Send(new RegisterGuestAccountCommand(
                    "Nguyễn Thành An", "+84912345678", "an.nguyen@example.com", "secret123"));

                Assert.Equal("0912345678", registered.Phone);
                Assert.True(!string.IsNullOrWhiteSpace(registered.AccessToken));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new RegisterGuestAccountCommand(
                        "An Khác", "0912345678", null, "secret456")),
                    "đã có tài khoản");

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new LoginGuestAccountCommand("0912345678", "wrongpass")),
                    "không đúng");

                var loggedIn = await sender.Send(new LoginGuestAccountCommand("0912345678", "secret123"));
                Assert.Equal(registered.GuestId, loggedIn.GuestId);

                var myBookings = await sender.Send(new GetMyGuestBookingsQuery(loggedIn.GuestId));
                Assert.Equal(1, myBookings.Count);
                Assert.Equal(bookingId, myBookings[0].Id);
                Assert.Equal(2400000m, myBookings[0].TotalAmount);
                Assert.Equal(0m, myBookings[0].PaidAmount);
                Assert.Equal(2400000m, myBookings[0].BalanceDue);
            }
        });

        t.TestAsync("Public Online Booking + VietQR Deposit Verification E2E: Pending -> SubmitPending -> Verify -> AutoConfirm + Receipt Email", async () =>
        {
            var (provider, sender, uow, email, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("pre", "Royal Forest Villa", 6, 4000000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("510", 5, rtId, 4400000m));
                DateTime checkIn = clock.HotelToday.AddDays(2);
                DateTime checkOut = checkIn.AddDays(3);

                // 1. Đặt phòng online công khai -> bắt đầu ở Pending (giữ chỗ 60 phút)
                var createdRes = await sender.Send(new CreateBookingCommand(
                    roomId, "Lương Quang Dũng", "0865274818", checkIn, checkOut,
                    GuestEmail: "dung@asagrand.vn",
                    IsPublicOnlineBooking: true));
                Assert.Equal(BookingStatus.Pending, createdRes.Status);
                var created = await uow.Bookings.GetByIdAsync(createdRes.Id);
                Assert.NotNull(created);
                Assert.Equal(clock.UtcNow.AddMinutes(60), created!.CheckInDeadlineUtc);

                // Sai SĐT -> null
                Assert.Null(await sender.Send(new SubmitPublicDepositCommand(created.BookingCode, "0999888777", 1000000m)));

                // 2. Khách khai báo đặt cọc 30% -> PendingVerification (PaidAmount VẪN LÀ 0, PendingDepositAmount = 30%)
                decimal deposit30 = Math.Round(created.TotalAmount * 0.3m, 0);
                var afterDeposit = await sender.Send(new SubmitPublicDepositCommand(
                    created.BookingCode, "+84865274818", deposit30, PaymentMethod.VietQr, "FT2633612345"));

                Assert.NotNull(afterDeposit);
                Assert.Equal(0m, afterDeposit!.PaidAmount);
                Assert.Equal(deposit30, afterDeposit.PendingDepositAmount);
                Assert.Equal(BookingStatus.Pending, afterDeposit.Status);

                // Chặn khai báo cọc mới vượt quá phần dư chưa khai báo
                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new SubmitPublicDepositCommand(
                        created.BookingCode, "0865274818", created.TotalAmount)),
                    "vượt quá");

                // 3. Quá 60 phút -> NoShow worker KHÔNG được hủy đơn này vì đang có PendingDepositAmount > 0!
                clock.Advance(TimeSpan.FromMinutes(90));
                int noShowCount = await sender.Send(new CancelExpiredNoShowBookingsCommand());
                Assert.Equal(0, noShowCount);
                Assert.Equal(BookingStatus.Pending, created.Status);

                // 4. Lễ tân xác minh giao dịch cọc -> PaidAmount = deposit30, PendingDepositAmount = 0, tự động Confirm + gửi email biên lai
                Guid paymentId = created.Payments.Single().Id;
                await sender.Send(new VerifyBookingPaymentCommand(created.Id, paymentId, "letan01"));
                Assert.Equal(BookingStatus.Confirmed, created.Status);
                Assert.Equal(deposit30, created.PaidAmount);
                Assert.Equal(0m, created.PendingDepositAmount);
                Assert.True(email.SentEmails.Any(m =>
                    m.ToEmail == "dung@asagrand.vn" &&
                    m.Subject.Contains(created.BookingCode) &&
                    m.Subject.Contains("đặt cọc", StringComparison.OrdinalIgnoreCase)));
            }
        });

        t.TestAsync("PR3 Operations: NoShow Worker (60m Pending & 3h Confirmed) + Late Arrival 00:30 AM Check-In", async () =>
        {
            // 2026-12-10 05:00 UTC = 12:00 VN
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("std", "Standard", 2, 1_000_000m));
                Guid room1 = await sender.Send(new CreateRoomCommand("101", 1, rtId, 1_000_000m));
                Guid room2 = await sender.Send(new CreateRoomCommand("102", 1, rtId, 1_000_000m));
                Guid room3 = await sender.Send(new CreateRoomCommand("103", 1, rtId, 1_000_000m));

                DateTime today = clock.HotelToday; // 2026-12-10
                // Đơn 1: Online Pending không cọc -> hết hạn sau 60 phút
                var pendingUnpaid = await sender.Send(new CreateBookingCommand(
                    room1, "Khách Bot Pending", "0901000001", today, today.AddDays(1), IsPublicOnlineBooking: true));
                // Đơn 2: Confirmed tại quầy chưa cọc -> hết hạn 17:00 VN (10:00 UTC)
                var confirmedUnpaid = await sender.Send(new CreateBookingCommand(
                    room2, "Khách NoShow Confirmed", "0901000002", today, today.AddDays(1)));
                // Đơn 3: Confirmed có đặt cọc (bảo vệ khỏi NoShow) -> khách bay trễ đến 00:30 AM ngày 2026-12-11
                var lateGuest = await sender.Send(new CreateBookingCommand(
                    room3, "Khách Bay Delay", "0901000003", today, today.AddDays(1)));
                await sender.Send(new RecordPaymentCommand(lateGuest.Id, 500_000m, PaymentMethod.VietQr, PaymentType.Deposit, "letan"));

                // +65 phút (13:05 VN): chỉ đơn Pending hết hạn -> NoShow
                clock.Advance(TimeSpan.FromMinutes(65));
                Assert.Equal(1, await sender.Send(new CancelExpiredNoShowBookingsCommand()));
                Assert.Equal(BookingStatus.NoShow, (await uow.Bookings.GetByIdAsync(pendingUnpaid.Id))!.Status);
                Assert.Equal(BookingStatus.Confirmed, (await uow.Bookings.GetByIdAsync(confirmedUnpaid.Id))!.Status);

                // Chuyển tới 00:30 AM VN ngày 2026-12-11 (2026-12-10 17:30 UTC):
                // Đơn Confirmed chưa cọc -> NoShow; Đơn đã cọc vẫn Confirmed & Check-in 00:30 AM thành công!
                clock.SetUtcNow(new DateTime(2026, 12, 10, 17, 30, 0, DateTimeKind.Utc));
                Assert.Equal(1, await sender.Send(new CancelExpiredNoShowBookingsCommand()));
                Assert.Equal(BookingStatus.NoShow, (await uow.Bookings.GetByIdAsync(confirmedUnpaid.Id))!.Status);
                Assert.Equal(BookingStatus.Confirmed, (await uow.Bookings.GetByIdAsync(lateGuest.Id))!.Status);

                await sender.Send(new CheckInBookingCommand(lateGuest.Id));
                Assert.Equal(BookingStatus.CheckedIn, (await uow.Bookings.GetByIdAsync(lateGuest.Id))!.Status);
            }
        });

        t.TestAsync("VIP Guest Perks E2E: Auto 10% Room Discount FolioItem & 6h Extended Hold Deadline", async () =>
        {
            var (provider, sender, uow, _) = CreateHost();
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("vip", "VIP Forest Suite", 2, 2000000m));
                Guid roomRegId = await sender.Send(new CreateRoomCommand("401", 4, rtId, 2000000m));
                Guid roomVipId = await sender.Send(new CreateRoomCommand("402", 4, rtId, 2000000m));
                DateTime checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(3);
                DateTime checkOut = checkIn.AddDays(2);

                Guid regularBookingId = (await sender.Send(new CreateBookingCommand(
                    roomRegId, "Khách Thường", "0901112233", checkIn, checkOut))).Id;
                var regularBooking = await uow.Bookings.GetByIdAsync(regularBookingId);
                Assert.NotNull(regularBooking);
                Assert.Equal(4000000m, regularBooking!.TotalAmount);

                var regVip = await sender.Send(new RegisterGuestAccountCommand(
                    "Khách VIP", "0908889999", "vip@asagrand.vn", "vip123456"));
                await sender.Send(new UpdateGuestCommand(
                    regVip.GuestId,
                    "Khách VIP",
                    "0908889999",
                    "vip@asagrand.vn",
                    IdentityType.Cccd,
                    "001099000111",
                    "VN",
                    null,
                    true,
                    "VIP Gold"));

                Guid vipBookingId = (await sender.Send(new CreateBookingCommand(
                    roomVipId, "Khách VIP", "0908889999", checkIn, checkOut))).Id;
                var vipBooking = await uow.Bookings.GetByIdAsync(vipBookingId);
                Assert.NotNull(vipBooking);

                Assert.Equal(3600000m, vipBooking!.TotalAmount);
                Assert.True((vipBooking.CheckInDeadlineUtc - regularBooking.CheckInDeadlineUtc).TotalHours >= 2.9);

                var folio = await sender.Send(new GetBookingFolioQuery(vipBookingId));
                Assert.NotNull(folio);
                Assert.True(folio!.Items.Any(i =>
                    i.Type == FolioItemType.Discount &&
                    i.Amount == -400000m &&
                    i.ReferenceCode == "VIP10"));
            }
        });

        t.TestAsync("IClock Midnight Boundary: CreateBookingCommandValidator uses HotelToday (UTC+7) deterministically", async () =>
        {
            var (provider, sender, _, _, _) = CreateHostWithClock(new DateTime(2026, 12, 5, 18, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new CreateBookingCommand(
                        Guid.NewGuid(),
                        "Khách Nửa Đêm",
                        "0909123456",
                        new DateTime(2026, 12, 5),
                        new DateTime(2026, 12, 6))));
            }
        });

        t.TestAsync("PR2 Guards: Duplicate RoomType Code, ChangeRoom MaxOccupancy & Sorted Lock, ToggleMaintenance Active Booking", async () =>
        {
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid smallTypeId = await sender.Send(new CreateRoomTypeCommand("STD", "Standard", 2, 1_000_000m));
                Guid bigTypeId = await sender.Send(new CreateRoomTypeCommand("FAM", "Family", 4, 2_000_000m));

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new CreateRoomTypeCommand("std", "Standard Duplicate", 2, 1_000_000m)),
                    "đã tồn tại");

                Guid smallRoom = await sender.Send(new CreateRoomCommand("101", 1, smallTypeId, 1_000_000m));
                Guid bigRoom = await sender.Send(new CreateRoomCommand("201", 2, bigTypeId, 2_000_000m));
                Guid bigRoom2 = await sender.Send(new CreateRoomCommand("202", 2, bigTypeId, 2_000_000m));

                DateTime today = clock.HotelToday;
                Guid bookingId = (await sender.Send(new CreateBookingCommand(
                    bigRoom, "Gia Đình 4 Người", "0901122334", today, today.AddDays(2), Adults: 3, Children: 1))).Id;

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new ToggleRoomMaintenanceCommand(bigRoom, true)),
                    "đơn đặt trước");

                await Assert.ThrowsAsync<DomainException>(
                    () => sender.Send(new ChangeRoomCommand(bookingId, smallRoom, "Đổi nhầm phòng nhỏ", false, "letan")),
                    "vượt quá sức chứa");

                int batchCountBefore = uow.BookingStore.LockedRoomBatches.Count;
                await sender.Send(new ChangeRoomCommand(bookingId, bigRoom2, "Đổi sang phòng 202", false, "letan"));
                Assert.True(uow.BookingStore.LockedRoomBatches.Count > batchCountBefore);
                var lockedIds = uow.BookingStore.LockedRoomBatches.Last();
                Assert.Equal(2, lockedIds.Count);
                Assert.True(lockedIds[0].CompareTo(lockedIds[1]) < 0);
            }
        });

        t.TestAsync("Bookings Timeline Query: returns overlapping active bookings, excludes Cancelled/NoShow & guards > 60 days", async () =>
        {
            var (provider, sender, uow, _, clock) = CreateHostWithClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc));
            using (provider)
            {
                Guid rtId = await sender.Send(new CreateRoomTypeCommand("DLX", "Deluxe", 2, 1_500_000m));
                Guid roomId = await sender.Send(new CreateRoomCommand("101", 1, rtId, 1_500_000m));
                DateTime today = clock.HotelToday;

                var activeBooking = await sender.Send(new CreateBookingCommand(
                    roomId, "Khách Timeline", "0909111001", today, today.AddDays(3), IsPublicOnlineBooking: true));
                var cancelledBooking = await sender.Send(new CreateBookingCommand(
                    roomId, "Khách Hủy", "0909111002", today.AddDays(4), today.AddDays(6)));
                await sender.Send(new CancelBookingCommand(cancelledBooking.Id));

                var timeline = await sender.Send(new GetBookingTimelineQuery(today, today.AddDays(14)));
                Assert.Equal(1, timeline.Count);
                Assert.Equal(activeBooking.Id, timeline[0].BookingId);

                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new GetBookingTimelineQuery(today, today)),
                    "sau ngày bắt đầu");
                await Assert.ThrowsAsync<ValidationException>(
                    () => sender.Send(new GetBookingTimelineQuery(today, today.AddDays(61))),
                    "tối đa là 60 ngày");
            }
        });

        t.TestAsync("Dynamic Weekend Pricing + PromoCode Redemption + AuditLog + Automated VietQR Webhook", async () =>
        {
            var uow = new InMemoryUnitOfWork();
            var email = new InMemoryEmailService();
            var clock = new FakeClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc));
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
            services.AddSingleton<IClock>(clock);
            services.AddSingleton<IUnitOfWork>(uow);
            services.AddSingleton<IEmailService>(email);
            services.AddSingleton<IBookingNotificationService>(new BookingNotificationService(email, clock));
            services.AddSingleton<IBookingReadRepository>(new InMemoryBookingReadRepository(uow));
            services.AddSingleton<IPasswordHasher, PasswordHasher>();
            services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
            services.AddSingleton<IWebhookIdempotencyStore, InMemoryWebhookIdempotencyStore>();
            services.AddSingleton<IPricingService>(new TestPricingService(20m)); // +20% đêm T6 & T7

            using var provider = services.BuildServiceProvider();
            var sender = provider.GetRequiredService<ISender>();

            Guid rtId = await sender.Send(new CreateRoomTypeCommand("DLX", "Deluxe", 2, 1_000_000m));
            Guid roomId = await sender.Send(new CreateRoomCommand("101", 1, rtId, 1_000_000m));

            await sender.Send(new CreatePromoCodeCommand(
                "WEEKEND200",
                "Giảm 200k cuối tuần",
                DiscountType.FixedAmount,
                200_000m,
                null,
                1_000_000m,
                clock.UtcNow.AddDays(-1),
                clock.UtcNow.AddDays(30),
                MaxUses: 5));

            // 2026-12-10 (Thu) -> 2026-12-12 (Sat): 2 đêm, trong đó 2026-12-11 là Thứ Sáu -> +20% = +200.000đ, trừ voucher -200.000đ -> 2.000.000đ
            var quote = await sender.Send(new GetStayPriceQuoteQuery(
                roomId, new DateTime(2026, 12, 10), new DateTime(2026, 12, 12), false, "WEEKEND200"));
            Assert.Equal(1, quote.WeekendNights);
            Assert.Equal(200_000m, quote.WeekendSurchargeAmount);
            Assert.Equal(200_000m, quote.PromoDiscountAmount);
            Assert.Equal(2_000_000m, quote.FinalTotal);

            var created = await sender.Send(new CreateBookingCommand(
                roomId,
                "Khách Cuối Tuần",
                "0909888999",
                new DateTime(2026, 12, 10),
                new DateTime(2026, 12, 12),
                GuestEmail: "weekend@test.vn",
                IsPublicOnlineBooking: true,
                PromoCode: "WEEKEND200"));

            Assert.Equal(2_000_000m, created.TotalAmount);
            Assert.Equal(BookingStatus.Pending, created.Status);

            var promo = await uow.PromoCodes.GetByCodeAsync("WEEKEND200");
            Assert.Equal(1, promo!.CurrentUses);

            // Ghi nhận AuditLog khi đổi giá phòng + giảm giá Folio
            await sender.Send(new UpdateRoomCommand(roomId, rtId, 1, 1_200_000m));
            await sender.Send(new AddFolioItemCommand(created.Id, FolioItemType.Discount, "Giảm thêm", -100_000m, null, "manager", "Manager"));

            // Khách khai báo cọc 500k -> Webhook VietQR tự động duyệt cọc + tự Confirm đơn
            await sender.Send(new SubmitPublicDepositCommand(created.BookingCode, "0909888999", 500_000m, PaymentMethod.VietQr, "FT-USER-1"));

            var webhookRes = await sender.Send(new ProcessVietQrWebhookCommand(
                "SePay",
                "SEPAY-TX-001",
                500_000m,
                $"ASA {created.BookingCode} CHUYEN KHOAN"));
            Assert.True(webhookRes.Matched);
            Assert.False(webhookRes.AlreadyProcessed);

            // Gửi trùng Webhook -> idempotent, không cộng tiền lần 2
            var dupRes = await sender.Send(new ProcessVietQrWebhookCommand(
                "SePay",
                "SEPAY-TX-001",
                500_000m,
                $"ASA {created.BookingCode} CHUYEN KHOAN"));
            Assert.True(dupRes.AlreadyProcessed);

            var bookingAfter = await uow.Bookings.GetWithFolioAsync(created.Id);
            Assert.Equal(BookingStatus.Confirmed, bookingAfter!.Status);
            Assert.Equal(500_000m, bookingAfter.PaidAmount);

            var auditLogs = await sender.Send(new GetAuditLogsQuery());
            Assert.True(auditLogs.Any(l => l.Action == "PromoCodeCreated"));
            Assert.True(auditLogs.Any(l => l.Action == "RoomPriceChanged"));
            Assert.True(auditLogs.Any(l => l.Action == "FolioDiscountApplied"));
            Assert.True(auditLogs.Any(l => l.Action == "VietQrWebhookAutoVerified"));
        });

        t.TestAsync("Phase 1 Security & Accounting: Guest Takeover Guard, Guest ChangePassword, Cancel Paid-Deposit Guard, Promo Release & Weekend Sync", async () =>
        {
            var uow = new InMemoryUnitOfWork();
            var email = new InMemoryEmailService();
            var clock = new FakeClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc)); // Thu 2026-12-10
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["JwtSettings:SecretKey"] = TestSecretKey,
                    ["JwtSettings:Issuer"] = "ASA_PMS_Hotel",
                    ["JwtSettings:Audience"] = "ASA_PMS_Clients",
                    ["JwtSettings:ExpirationMinutes"] = "15"
                })
                .Build();

            var services = new ServiceCollection();
            services.AddApplication();
            services.AddSingleton<IConfiguration>(config);
            services.AddSingleton<IClock>(clock);
            services.AddSingleton<IUnitOfWork>(uow);
            services.AddSingleton<IEmailService>(email);
            services.AddSingleton<IBookingNotificationService>(new BookingNotificationService(email, clock));
            services.AddSingleton<IBookingReadRepository>(new InMemoryBookingReadRepository(uow));
            services.AddSingleton<IPasswordHasher, PasswordHasher>();
            services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
            services.AddSingleton<IWebhookIdempotencyStore, InMemoryWebhookIdempotencyStore>();
            services.AddSingleton<IPricingService>(new TestPricingService(20m));

            using var provider = services.BuildServiceProvider();
            var sender = provider.GetRequiredService<ISender>();

            Guid dlxType = await sender.Send(new CreateRoomTypeCommand("DLX", "Deluxe", 2, 1_000_000m));
            Guid sutType = await sender.Send(new CreateRoomTypeCommand("SUT", "Suite", 4, 1_500_000m));
            Guid room101 = await sender.Send(new CreateRoomCommand("101", 1, dlxType, 1_000_000m));
            Guid room201 = await sender.Send(new CreateRoomCommand("201", 2, sutType, 1_500_000m));

            // 1. Account Takeover Guard: tạo khách đã lưu trú có email -> chặn đăng ký bằng email khác
            var existingBooking = await sender.Send(new CreateBookingCommand(
                room101, "Trần Bảo Châu", "0905551111",
                new DateTime(2026, 12, 10), new DateTime(2026, 12, 11),
                GuestEmail: "chau.tran@example.com"));

            await Assert.ThrowsAsync<DomainException>(
                () => sender.Send(new RegisterGuestAccountCommand("Kẻ Mạo Danh", "0905551111", "hacker@evil.com", "secret123")),
                "email đã đăng ký");

            var claimed = await sender.Send(new RegisterGuestAccountCommand(
                "Trần Bảo Châu", "0905551111", "chau.tran@example.com", "secret123"));
            Assert.True(!string.IsNullOrWhiteSpace(claimed.AccessToken));

            // Đổi mật khẩu dành riêng cho Guest
            await Assert.ThrowsAsync<DomainException>(
                () => sender.Send(new ChangeGuestPasswordCommand(claimed.GuestId, "wrongpass", "newpass123")),
                "không chính xác");
            await sender.Send(new ChangeGuestPasswordCommand(claimed.GuestId, "secret123", "newpass123"));
            var relogin = await sender.Send(new LoginGuestAccountCommand("0905551111", "newpass123"));
            Assert.Equal(claimed.GuestId, relogin.GuestId);

            // Hủy đơn 1 để giải phóng phòng 101
            await sender.Send(new CancelBookingCommand(existingBooking.Id));

            // 2. Promo release + Paid Deposit Guard khi hủy đơn
            await sender.Send(new CreatePromoCodeCommand(
                "FLASH100", "Giảm 100k", DiscountType.FixedAmount, 100_000m, null, 0m,
                clock.UtcNow.AddDays(-1), clock.UtcNow.AddDays(10), MaxUses: 1));

            var paidPromoBooking = await sender.Send(new CreateBookingCommand(
                room101, "Lê Minh Đức", "0905552222",
                new DateTime(2026, 12, 10), new DateTime(2026, 12, 11),
                PromoCode: "FLASH100"));

            var promoAfterCreate = await uow.PromoCodes.GetByCodeAsync("FLASH100");
            Assert.Equal(1, promoAfterCreate!.CurrentUses);

            await sender.Send(new RecordPaymentCommand(
                paidPromoBooking.Id, 300_000m, PaymentMethod.VietQr, PaymentType.Deposit, "letan"));

            // Chặn hủy mặc định khi đã có tiền cọc xác minh
            await Assert.ThrowsAsync<DomainException>(
                () => sender.Send(new CancelBookingCommand(paidPromoBooking.Id)),
                "đã ghi nhận thanh toán");

            // Chặn Receptionist bật AllowCancelWithPaidDeposit
            await Assert.ThrowsAsync<UnauthorizedAccessException>(
                () => sender.Send(new CancelBookingCommand(paidPromoBooking.Id, AllowCancelWithPaidDeposit: true, ActorName: "letan", ActorRole: "Receptionist")),
                "Quản lý hoặc Admin");

            // Manager xác nhận hủy giữ cọc -> hoàn lượt PromoCode về 0 và ghi AuditLog
            await sender.Send(new CancelBookingCommand(paidPromoBooking.Id, AllowCancelWithPaidDeposit: true, ActorName: "manager", ActorRole: "Manager"));
            var promoAfterCancel = await uow.PromoCodes.GetByCodeAsync("FLASH100");
            Assert.Equal(0, promoAfterCancel!.CurrentUses);
            var logs = await sender.Send(new GetAuditLogsQuery());
            Assert.True(logs.Any(l => l.Action == "BookingCancelledWithDepositRetained"));

            // 3. Weekend surcharge sync trên ExtendStay -> ChangeRoom -> EarlyCheckOut + Overpayment Webhook Alert
            // 2026-12-10 (Thu) -> 2026-12-11 (Fri): 1 đêm thường = 1.000.000đ
            var stayBooking = await sender.Send(new CreateBookingCommand(
                room101, "Phạm Gia Hân", "0905553333",
                new DateTime(2026, 12, 10), new DateTime(2026, 12, 11)));
            Assert.Equal(1_000_000m, stayBooking.TotalAmount);

            await sender.Send(new CheckInBookingCommand(stayBooking.Id));

            // Gia hạn sang 2026-12-12 (thêm đêm T6 11/12 -> +1.000.000đ + 200.000đ phụ thu cuối tuần = 2.200.000đ)
            await sender.Send(new ExtendStayCommand(stayBooking.Id, new DateTime(2026, 12, 12), "letan"));
            var afterExtend = await uow.Bookings.GetWithFolioAsync(stayBooking.Id);
            Assert.Equal(2_200_000m, afterExtend!.TotalAmount);

            // Đổi lên phòng 201 (1.500.000đ/đêm) cho 2 đêm (T5 + T6): +1.000.000đ tiền phòng + 100.000đ chênh lệch phụ thu T6 = 3.300.000đ
            await sender.Send(new ChangeRoomCommand(stayBooking.Id, room201, "Nâng hạng", true, "letan"));
            var afterUpgrade = await uow.Bookings.GetWithFolioAsync(stayBooking.Id);
            Assert.Equal(3_300_000m, afterUpgrade!.TotalAmount);

            // Khách chuyển khoản dư 4.000.000đ qua Webhook VietQR -> hạch toán đủ 3.300.000đ & ghi AuditLog cảnh báo chuyển dư 700.000đ
            var overpayRes = await sender.Send(new ProcessVietQrWebhookCommand(
                "SePay", "SEPAY-OVER-001", 4_000_000m, $"ASA {stayBooking.BookingCode}"));
            Assert.True(overpayRes.Matched);
            Assert.Contains("chuyển dư", overpayRes.Message);
            var afterOverpayLogs = await sender.Send(new GetAuditLogsQuery());
            Assert.True(afterOverpayLogs.Any(l => l.Action == "VietQrWebhookOverpayment"));

            // Trả phòng sớm về ngày 11/12 (bỏ đêm T6 11/12): giảm -1.500.000đ tiền phòng & hoàn -300.000đ phụ thu T6 -> còn 1.500.000đ (hoàn dư 1.800.000đ)
            await sender.Send(new EarlyCheckOutCommand(stayBooking.Id, new DateTime(2026, 12, 11), 0m, PaymentMethod.BankTransfer, "letan"));
            var afterEarly = await uow.Bookings.GetWithFolioAsync(stayBooking.Id);
            Assert.Equal(BookingStatus.CheckedOut, afterEarly!.Status);
            Assert.Equal(1_500_000m, afterEarly.TotalAmount);
            Assert.Equal(0m, afterEarly.BalanceDue);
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
                PaidAmount = b.PaidAmount,
                PendingDepositAmount = b.PendingDepositAmount,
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
                PaidAmount = matched.PaidAmount,
                PendingDepositAmount = matched.PendingDepositAmount,
                Status = matched.Status,
                CreatedAt = matched.CreatedAt,
                CheckInDeadlineUtc = matched.CheckInDeadlineUtc,
                HoldExtensionMinutes = matched.HoldExtensionMinutes,
                HoldNote = matched.HoldNote
            };
        }

        public async Task<IReadOnlyList<BookingTimelineItemDto>> GetTimelineAsync(
            DateTime fromDate,
            DateTime toDate,
            CancellationToken cancellationToken = default)
        {
            DateTime from = fromDate.Date;
            DateTime to = toDate.Date;
            var bookings = await _uow.Bookings.GetAllAsync(cancellationToken);

            return bookings
                .Where(b =>
                    b.Status != BookingStatus.Cancelled
                    && b.Status != BookingStatus.NoShow
                    && b.CheckInDate < to
                    && b.CheckOutDate > from)
                .OrderBy(b => b.CheckInDate)
                .Select(b => new BookingTimelineItemDto(
                    b.Id,
                    b.BookingCode,
                    b.RoomId,
                    b.GuestName,
                    b.GuestPhone,
                    b.CheckInDate,
                    b.CheckOutDate,
                    b.Status,
                    b.Status.ToString(),
                    b.TotalAmount,
                    b.PaidAmount,
                    b.PendingDepositAmount,
                    b.BalanceDue))
                .ToList();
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
