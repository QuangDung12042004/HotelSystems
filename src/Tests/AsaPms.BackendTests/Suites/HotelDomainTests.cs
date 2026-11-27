using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace AsaPms.BackendTests.Suites;

public static class HotelDomainTests
{
    public static Task RegisterAsync(TestSuiteRunner.TestContext t)
    {
        t.Test("RoomType: normalizes Code to uppercase and validates negative price", () =>
        {
            var rt = new RoomType("dlx", "Deluxe Ocean", 2, 1200000m);
            Assert.Equal("DLX", rt.Code);
            Assert.Equal("Deluxe Ocean", rt.Name);
            Assert.Equal(2, rt.MaxOccupancy);
            Assert.Equal(1200000m, rt.DefaultPricePerNight);

            Assert.Throws<DomainException>(() => new RoomType("dlx", "Deluxe", 2, -1m), "không được nhỏ hơn 0");
            Assert.Throws<DomainException>(() => new RoomType("", "Deluxe", 2, 1000000m), "Mã hạng phòng");
        });

        t.Test("RoomType: UpdateInfo and UpdateDefaultPrice mutate fields and UpdateAt", () =>
        {
            var rt = new RoomType("sut", "Suite", 4, 2500000m);
            rt.UpdateInfo("President VIP Suite", 6);
            rt.UpdateDefaultPrice(3200000m);

            Assert.Equal("President VIP Suite", rt.Name);
            Assert.Equal(6, rt.MaxOccupancy);
            Assert.Equal(3200000m, rt.DefaultPricePerNight);
            Assert.NotNull(rt.UpdateAt);
        });

        t.Test("Room: full lifecycle Available -> Occupied -> Dirty -> Available", () =>
        {
            var room = new Room(Guid.NewGuid(), "101", 1, 1200000m);
            Assert.Equal(RoomStatus.Available, room.Status);

            room.Checkin();
            Assert.Equal(RoomStatus.Occupied, room.Status);
            Assert.Throws<DomainException>(() => room.Checkin(), "không có sẵn");

            room.CheckOut();
            Assert.Equal(RoomStatus.Dirty, room.Status);
            Assert.Throws<DomainException>(() => room.CheckOut(), "không đang được sử dụng");

            room.MarkAsClean();
            Assert.Equal(RoomStatus.Available, room.Status);
        });

        t.Test("Room: blocks maintenance when Occupied, allows toggle when Available", () =>
        {
            var room = new Room(Guid.NewGuid(), "202", 2, 1800000m);
            room.Checkin();
            Assert.Throws<DomainException>(() => room.PutUnderMaintenance(), "đang được sử dụng");

            room.CheckOut();
            room.MarkAsClean();
            room.PutUnderMaintenance();
            Assert.Equal(RoomStatus.Maintenance, room.Status);

            room.FinishMaintenance();
            Assert.Equal(RoomStatus.Available, room.Status);
        });

        t.Test("Room: UpdateDetails validates floor > 0 and non-negative price", () =>
        {
            var room = new Room(Guid.NewGuid(), "301", 3, 1500000m);
            var newTypeId = Guid.NewGuid();

            Assert.Throws<DomainException>(() => room.UpdateDetails(newTypeId, 0, 1500000m), "lớn hơn 0");
            Assert.Throws<DomainException>(() => room.UpdateDetails(newTypeId, 4, -500m), "nhỏ hơn 0");

            room.UpdateDetails(newTypeId, 4, 1950000m);
            Assert.Equal(newTypeId, room.RoomTypeId);
            Assert.Equal(4, room.floor);
            Assert.Equal(1950000m, room.BasePricePerNight);
        });

        t.Test("Booking: calculates TotalAmount = nights * PricePerNight and sets 3h CheckInDeadlineUtc", () =>
        {
            var checkIn = DateTime.UtcNow.AddHours(7).Date.AddDays(1);
            var checkOut = checkIn.AddDays(3);

            var booking = new Booking(Guid.NewGuid(), "  Nguyễn Văn A ", " 0909123456 ", checkIn, checkOut, 1200000m);

            Assert.Equal("Nguyễn Văn A", booking.GuestName);
            Assert.Equal("0909123456", booking.GuestPhone);
            Assert.Equal(BookingStatus.Confirmed, booking.Status);
            Assert.Equal(3600000m, booking.TotalAmount);
            Assert.True(booking.BookingCode.StartsWith("BK-", StringComparison.Ordinal));

            DateTime expectedStandardUtc = DateTime.SpecifyKind(checkIn.Date.AddHours(7), DateTimeKind.Utc);
            DateTime expectedBase = expectedStandardUtc > booking.CreatedAt ? expectedStandardUtc : booking.CreatedAt;
            Assert.Equal(expectedBase.AddHours(3), booking.CheckInDeadlineUtc);
        });

        t.Test("Booking: rejects invalid dates, empty guest or negative price", () =>
        {
            var checkIn = DateTime.UtcNow.Date.AddDays(1);
            Assert.Throws<DomainException>(
                () => new Booking(Guid.NewGuid(), "", "0909123456", checkIn, checkIn.AddDays(1), 1000000m),
                "Tên khách hàng");
            Assert.Throws<DomainException>(
                () => new Booking(Guid.NewGuid(), "Khách A", "0909123456", checkIn, checkIn, 1000000m),
                "Ngày trả phòng");
            Assert.Throws<DomainException>(
                () => new Booking(Guid.NewGuid(), "Khách A", "0909123456", checkIn, checkIn.AddDays(2), -10m),
                "nhỏ hơn 0");
        });

        t.Test("Booking: AddPosCharge & CheckOutGuest accumulate POS charges into TotalAmount", () =>
        {
            var checkIn = DateTime.UtcNow.Date;
            var booking = new Booking(Guid.NewGuid(), "Khách VIP", "0909888777", checkIn, checkIn.AddDays(2), 2000000m);

            // Chưa Check-in không được cộng phí POS
            Assert.Throws<DomainException>(() => booking.AddPosCharge(150000m), "Checked-In");

            booking.CheckInGuest();
            booking.AddPosCharge(250000m);
            booking.AddPosCharge(150000m);
            Assert.Equal(400000m, booking.PosCharges);
            Assert.Equal(4400000m, booking.TotalAmount);

            booking.CheckOutGuest(50000m);
            Assert.Equal(BookingStatus.CheckedOut, booking.Status);
            Assert.Equal(450000m, booking.PosCharges);
            Assert.Equal(4450000m, booking.TotalAmount);
        });

        t.Test("Booking: ExtendHold enforces 60-minute max cumulative extension & Confirmed status", () =>
        {
            var checkIn = DateTime.UtcNow.Date.AddDays(1);
            var booking = new Booking(Guid.NewGuid(), "Khách Trễ", "0912345678", checkIn, checkIn.AddDays(1), 1000000m);
            DateTime originalDeadline = booking.CheckInDeadlineUtc;

            booking.ExtendHold(30, "Kẹt xe sân bay");
            Assert.Equal(30, booking.HoldExtensionMinutes);
            Assert.Equal(originalDeadline.AddMinutes(30), booking.CheckInDeadlineUtc);
            Assert.Equal("Kẹt xe sân bay", booking.HoldNote);

            // Cộng thêm 30 phút = tổng 60 phút -> hợp lệ
            booking.ExtendHold(30);
            Assert.Equal(60, booking.HoldExtensionMinutes);
            Assert.Equal(originalDeadline.AddMinutes(60), booking.CheckInDeadlineUtc);

            // Vượt quá 60 phút -> chặn
            Assert.Throws<DomainException>(() => booking.ExtendHold(1), "tối đa 60 phút");

            booking.CheckInGuest();
            Assert.Throws<DomainException>(() => booking.ExtendHold(10), "Confirmed");
        });

        t.Test("Booking: CancelAsNoShow only cancels Confirmed bookings and records reason", () =>
        {
            var checkIn = DateTime.UtcNow.Date.AddDays(1);
            var noShow = new Booking(Guid.NewGuid(), "Khách NoShow", "0911111111", checkIn, checkIn.AddDays(1), 1000000m);
            noShow.CancelAsNoShow();
            Assert.Equal(BookingStatus.Cancelled, noShow.Status);
            Assert.Contains("No-show", noShow.HoldNote);

            var checkedIn = new Booking(Guid.NewGuid(), "Khách Đã Tới", "0922222222", checkIn, checkIn.AddDays(1), 1000000m);
            checkedIn.CheckInGuest();
            checkedIn.CancelAsNoShow();
            Assert.Equal(BookingStatus.CheckedIn, checkedIn.Status);
        });

        t.Test("AppUser: enforces allowed roles and supports Activate/Deactivate", () =>
        {
            var user = new AppUser("  LeTan01 ", "hashed_pw", "Nguyễn Lễ Tân", "receptionist");
            Assert.Equal("letan01", user.UserName);
            Assert.Equal("Receptionist", user.Role);
            Assert.True(user.IsActive);

            user.Deactivate();
            Assert.False(user.IsActive);
            user.Activate();
            Assert.True(user.IsActive);

            Assert.Throws<DomainException>(
                () => new AppUser("hacker", "hashed_pw", "Hacker", "SuperRoot"),
                "Vai trò (Role) không hợp lệ");
        });

        return Task.CompletedTask;
    }
}
