using AsaPms.BackendTests.Fakes;
using Hotel.Application.Common.Exceptions;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Infrastructure.Persistence;
using Hotel.Infrastructure.Persistence.DapperQueries;
using Hotel.Infrastructure.Persistence.Repositories;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace AsaPms.BackendTests.Suites;

/// <summary>
/// Kiểm thử tích hợp trên SQL Server thật (LocalDB hoặc Docker SQL Server).
/// Bắt buộc fail khi đặt ASA_REQUIRE_SQL=1; tự bỏ qua an toàn nếu SQL Server cục bộ chưa chạy.
/// </summary>
public static class HotelSqlServerIntegrationTests
{
    private const string DefaultServer = "(localdb)\\MSSQLLocalDB";

    private static UnitOfWork CreateUnitOfWork(HotelDbContext db)
        => new(
            db,
            new RoomTypeRepository(db),
            new BookingRepository(db),
            new GuestRepository(db),
            new RoomRepository(db),
            new UserRepository(db),
            new RefreshTokenRepository(db),
            new AuditLogRepository(db),
            new PromoCodeRepository(db));

    public static async Task RegisterAsync(TestSuiteRunner.TestContext t)
    {
        bool requireSql = string.Equals(
            Environment.GetEnvironmentVariable("ASA_REQUIRE_SQL"),
            "1",
            StringComparison.OrdinalIgnoreCase);

        string? baseConnectionString = Environment.GetEnvironmentVariable("ASA_TEST_SQL_CONNECTION");
        string testDbName = $"ASA_HotelDb_Test_{Guid.NewGuid():N}"[..36];
        string connectionString = BuildEphemeralConnectionString(baseConnectionString, testDbName);

        bool canConnect = await TryCheckSqlServerOnlineAsync(connectionString);
        if (!canConnect)
        {
            if (requireSql)
            {
                t.Test("SQL Server Integration Prerequisite (ASA_REQUIRE_SQL=1)", () =>
                    throw new AssertionException(
                        $"SQL Server không khả dụng với chuỗi kết nối kiểm thử (ASA_TEST_SQL_CONNECTION='{baseConnectionString ?? DefaultServer}')."));
            }
            else
            {
                Console.WriteLine("  [SKIP] SQL Server (LocalDB/Docker) chưa sẵn sàng trong môi trường này — bỏ qua SQL Integration Tests (đặt ASA_REQUIRE_SQL=1 để bắt buộc).");
            }
            return;
        }

        t.TestAsync("SQL Server Cases 1-4: MigrateAsync + Soft Delete LEFT JOIN + sp_GetRoomRack + Deadlock-Free UPDLOCK + Field Access & RowVersion Concurrency", async () =>
        {
            var options = new DbContextOptionsBuilder<HotelDbContext>()
                .UseSqlServer(connectionString)
                .Options;

            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:HotelDbConnection"] = connectionString
                })
                .Build();

            var clock = new FakeClock(new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc));

            try
            {
                Guid roomAId;
                Guid roomBId;
                Guid trackedBookingId;
                Guid pendingPaymentId;

                await using (var setupDb = new HotelDbContext(options))
                {
                    await setupDb.Database.MigrateAsync();

                    var activeRt = new RoomType("DLX", "Deluxe Forest", 2, 1_500_000m);
                    var deletedRt = new RoomType("OLD", "Retired Villa", 4, 3_000_000m);
                    setupDb.RoomTypes.AddRange(activeRt, deletedRt);

                    var roomKeep = new Room(activeRt.Id, "101", 1, 1_500_000m);
                    var roomSwapB = new Room(activeRt.Id, "103", 1, 1_500_000m);
                    var roomWillSoftDelete = new Room(activeRt.Id, "102", 1, 1_800_000m);
                    var roomOfDeletedType = new Room(deletedRt.Id, "999", 9, 3_000_000m);
                    setupDb.Rooms.AddRange(roomKeep, roomSwapB, roomWillSoftDelete, roomOfDeletedType);
                    roomAId = roomKeep.Id;
                    roomBId = roomSwapB.Id;

                    var guest = new Guest("Nguyễn Văn Lịch Sử", "0909777888", "history@test.vn");
                    setupDb.Guests.Add(guest);

                    var booking = new Booking(
                        roomWillSoftDelete.Id,
                        guest.FullName,
                        guest.Phone,
                        new DateTime(2026, 12, 8),
                        new DateTime(2026, 12, 10),
                        1_800_000m,
                        guestId: guest.Id,
                        createdAtUtc: clock.UtcNow);
                    booking.CheckInGuest(utcNow: clock.UtcNow);
                    booking.RecordPayment(new Payment(booking.Id, booking.TotalAmount, PaymentMethod.Cash, PaymentType.Settlement, "test", paidAtUtc: clock.UtcNow));
                    booking.CheckOutGuest(utcNow: clock.UtcNow);
                    setupDb.Bookings.Add(booking);

                    var activeBooking = new Booking(
                        roomKeep.Id,
                        "Khách Tracking EF",
                        "0909666555",
                        new DateTime(2026, 12, 10),
                        new DateTime(2026, 12, 12),
                        1_500_000m,
                        createdAtUtc: clock.UtcNow,
                        initialStatus: BookingStatus.Pending);
                    var pendingPay = new Payment(
                        activeBooking.Id,
                        500_000m,
                        PaymentMethod.VietQr,
                        PaymentType.Deposit,
                        "guest-online",
                        status: PaymentStatus.PendingVerification,
                        paidAtUtc: clock.UtcNow);
                    activeBooking.RecordPayment(pendingPay);
                    pendingPaymentId = pendingPay.Id;
                    setupDb.Bookings.Add(activeBooking);
                    trackedBookingId = activeBooking.Id;

                    await setupDb.SaveChangesAsync();

                    // Xóa mềm phòng đã có hóa đơn CheckedOut và xóa mềm hạng phòng OLD
                    roomWillSoftDelete.SoftDelete();
                    deletedRt.SoftDelete();
                    await setupDb.SaveChangesAsync();

                    // Case 1: EF Core LEFT JOIN + IgnoreQueryFilters() + PendingDepositAmount subquery
                    var bookingReadRepo = new BookingReadRepository(setupDb);
                    var allBookings = await bookingReadRepo.GetBookingsAsync(null, booking.BookingCode);
                    Assert.Equal(1, allBookings.Count);
                    Assert.Equal("102", allBookings[0].RoomNumber);
                    Assert.Equal("Deluxe Forest", allBookings[0].RoomTypeName);

                    var pendingSummary = await bookingReadRepo.GetBookingsAsync((int)BookingStatus.Pending, activeBooking.BookingCode);
                    Assert.Equal(1, pendingSummary.Count);
                    Assert.Equal(500_000m, pendingSummary[0].PendingDepositAmount);

                    // Kiểm tra SQL query Timeline (Tape Chart) dịch chuẩn EF Core + trả đúng đơn giao khoảng ngày
                    var timeline = await bookingReadRepo.GetTimelineAsync(new DateTime(2026, 12, 9), new DateTime(2026, 12, 15));
                    Assert.True(timeline.Any(x => x.BookingId == trackedBookingId && x.PendingDepositAmount == 500_000m),
                        "GetTimelineAsync phải trả về đơn active giao với khoảng ngày kèm PendingDepositAmount chính xác.");

                    // GetExpiredUnpaidBookingsAsync phải bỏ qua đơn có PendingDepositAmount > 0 dù đã quá hạn
                    var bookingRepo = new BookingRepository(setupDb);
                    var expiredList = await bookingRepo.GetExpiredUnpaidBookingsAsync(clock.UtcNow.AddDays(5));
                    Assert.False(expiredList.Any(b => b.Id == trackedBookingId),
                        "GetExpiredUnpaidBookingsAsync không được lấy đơn đang có giao dịch cọc chờ xác minh.");

                    var reportRepo = new ReportReadRepository(setupDb, clock);
                    var report = await reportRepo.GetRevenueReportAsync(
                        new DateTime(2026, 12, 9),
                        new DateTime(2026, 12, 11));
                    Assert.True(report.Invoices.Any(i => i.BookingId == booking.Id),
                        "Báo cáo doanh thu phải giữ nguyên hóa đơn lịch sử của phòng đã xóa mềm.");

                    var folio = await bookingRepo.GetWithFolioAsync(booking.Id);
                    Assert.NotNull(folio, "GetWithFolioAsync không được trả null khi phòng bị xóa mềm.");
                    Assert.Equal("102", folio!.Room?.RoomNumber);

                    var guestRepo = new GuestRepository(setupDb);
                    var guestWithBookings = await guestRepo.GetWithBookingsAsync(guest.Id);
                    Assert.NotNull(guestWithBookings);
                    Assert.Equal(1, guestWithBookings!.Bookings.Count);

                    // Case 4: Dapper sp_GetRoomRack lọc đủ r.IsDeleted = 0 và rt.IsDeleted = 0
                    var roomReadRepo = new RoomReadRepository(config);
                    var rack = await roomReadRepo.GetRoomRackAsync(null, null);
                    Assert.True(rack.Any(r => r.RoomNumber == "101"), "Phòng đang hoạt động 101 phải xuất hiện trên RoomRack.");
                    Assert.False(rack.Any(r => r.RoomNumber == "102"), "Phòng đã xóa mềm 102 không được xuất hiện trên RoomRack.");
                    Assert.False(rack.Any(r => r.RoomNumber == "999"), "Phòng thuộc hạng phòng đã xóa mềm 999 không được xuất hiện trên RoomRack.");

                    // ConflictException khi trùng Unique Index
                    var uow = CreateUnitOfWork(setupDb);
                    await uow.Rooms.AddAsync(new Room(activeRt.Id, "101", 1, 1_500_000m));
                    await Assert.ThrowsAsync<ConflictException>(
                        () => uow.SaveChangesAsync(),
                        "Số phòng đã tồn tại");
                }

                // Case 2: Hai giao dịch đồng thời khóa chéo Phòng A <-> Phòng B bằng LockRoomsForBookingAsync không deadlock
                var taskAB = Task.Run(async () =>
                {
                    await using var db1 = new HotelDbContext(options);
                    var uow1 = CreateUnitOfWork(db1);
                    await uow1.BeginTransactionAsync();
                    await uow1.Bookings.LockRoomsForBookingAsync(new[] { roomAId, roomBId });
                    await Task.Delay(120);
                    await uow1.CommitTransactionAsync();
                });

                var taskBA = Task.Run(async () =>
                {
                    await using var db2 = new HotelDbContext(options);
                    var uow2 = CreateUnitOfWork(db2);
                    await uow2.BeginTransactionAsync();
                    await uow2.Bookings.LockRoomsForBookingAsync(new[] { roomBId, roomAId });
                    await Task.Delay(120);
                    await uow2.CommitTransactionAsync();
                });

                await Task.WhenAll(taskAB, taskBA);

                // Case 3A: VerifyPayment vs CancelBooking tranh chấp RowVersion đồng thời trên SQL Server
                await using (var ctxVerify = new HotelDbContext(options))
                await using (var ctxCancel = new HotelDbContext(options))
                {
                    var uowVerify = CreateUnitOfWork(ctxVerify);
                    var uowCancel = CreateUnitOfWork(ctxCancel);

                    var bVerify = await uowVerify.Bookings.GetWithFolioAsync(trackedBookingId);
                    var bCancel = await uowCancel.Bookings.GetWithFolioAsync(trackedBookingId);

                    bVerify!.VerifyPayment(pendingPaymentId, "letan01", clock.UtcNow);
                    await uowVerify.SaveChangesAsync();

                    bCancel!.CancelBooking(clock.UtcNow);
                    await Assert.ThrowsAsync<ConcurrencyException>(() => uowCancel.SaveChangesAsync());
                }

                // Case 3B: PropertyAccessMode.Field + ValueGeneratedNever() lưu child FolioItem & Payment không cần DbSet.Add
                await using (var db3 = new HotelDbContext(options))
                {
                    var uow3 = CreateUnitOfWork(db3);
                    var loaded = await uow3.Bookings.GetWithFolioAsync(trackedBookingId);
                    Assert.NotNull(loaded);
                    loaded!.AddFolioItem(new FolioItem(loaded.Id, FolioItemType.Minibar, "Nước suối EF Field", 100_000m, createdBy: "test"));
                    loaded.RecordPayment(new Payment(loaded.Id, 200_000m, PaymentMethod.Cash, PaymentType.Deposit, "test"));
                    await uow3.SaveChangesAsync();
                }

                // Case 3C: Thêm FolioItem khi KHÔNG Include(FolioItems) (như PosChargeSyncService)
                await using (var db3b = new HotelDbContext(options))
                {
                    var loadedNoInclude = await db3b.Bookings.FirstAsync(b => b.Id == trackedBookingId);
                    loadedNoInclude.CheckInGuest(clock.HotelLocalNow, utcNow: clock.UtcNow);
                    loadedNoInclude.AddFolioItem(new FolioItem(loadedNoInclude.Id, FolioItemType.PosCharge, "POS No Include", 200_000m, "POS-99", "POS"));
                    await db3b.SaveChangesAsync();
                }

                await using (var verifyDb = new HotelDbContext(options))
                {
                    var verified = await new BookingRepository(verifyDb).GetWithFolioAsync(trackedBookingId);
                    Assert.NotNull(verified);
                    Assert.Equal(3, verified!.FolioItems.Count);
                    Assert.Equal(2, verified.Payments.Count);
                    Assert.Equal(3_300_000m, verified.TotalAmount);
                    Assert.Equal(700_000m, verified.PaidAmount);

                    // Xác minh 3 bảng mới từ Migration 20261203190000 hoạt động trên SQL Server thật
                    var auditRepo = new AuditLogRepository(verifyDb);
                    await auditRepo.AddAsync(new AuditLog("admin", "Admin", "SqlSmoke", "Booking", verified.BookingCode, "Kiểm thử bảng AuditLogs", occurredAtUtc: clock.UtcNow));

                    var promoRepo = new PromoCodeRepository(verifyDb);
                    await promoRepo.AddAsync(new PromoCode("SQLTEST10", "Test SQL", DiscountType.Percent, 10m, 200_000m, 500_000m, clock.UtcNow.AddDays(-1), clock.UtcNow.AddDays(30)));
                    await verifyDb.SaveChangesAsync();

                    var loadedPromo = await promoRepo.GetByCodeAsync("sqltest10");
                    Assert.NotNull(loadedPromo);
                    var logs = await auditRepo.SearchAsync("SqlSmoke", verified.BookingCode);
                    Assert.Equal(1, logs.Count);
                }
            }
            finally
            {
                await DropEphemeralDatabaseAsync(connectionString);
            }
        });
    }

    private static string BuildEphemeralConnectionString(string? baseConn, string dbName)
    {
        var builder = string.IsNullOrWhiteSpace(baseConn)
            ? new SqlConnectionStringBuilder
            {
                DataSource = DefaultServer,
                IntegratedSecurity = true,
                TrustServerCertificate = true,
                ConnectTimeout = 3
            }
            : new SqlConnectionStringBuilder(baseConn);

        builder.InitialCatalog = dbName;
        if (builder.ConnectTimeout > 5) builder.ConnectTimeout = 5;
        return builder.ConnectionString;
    }

    private static async Task<bool> TryCheckSqlServerOnlineAsync(string testConnectionString)
    {
        try
        {
            var masterBuilder = new SqlConnectionStringBuilder(testConnectionString)
            {
                InitialCatalog = "master",
                ConnectTimeout = 3
            };
            await using var conn = new SqlConnection(masterBuilder.ConnectionString);
            await conn.OpenAsync();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static async Task DropEphemeralDatabaseAsync(string testConnectionString)
    {
        try
        {
            var options = new DbContextOptionsBuilder<HotelDbContext>()
                .UseSqlServer(testConnectionString)
                .Options;
            await using var db = new HotelDbContext(options);
            await db.Database.EnsureDeletedAsync();
        }
        catch
        {
            // Ignore cleanup errors on ephemeral DB
        }
    }
}
