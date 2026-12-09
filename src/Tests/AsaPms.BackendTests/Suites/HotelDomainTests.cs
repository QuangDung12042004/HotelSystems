using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace AsaPms.BackendTests.Suites;

public static class HotelDomainTests
{
    public static Task RegisterAsync(TestSuiteRunner.TestContext t)
    {
        t.Test("RoomType: normalizes Code to uppercase and validates maxOccupancy > 0 & non-negative price", () =>
        {
            var rt = new RoomType("dlx", "Deluxe Ocean", 2, 1200000m);
            Assert.Equal("DLX", rt.Code);
            Assert.Equal("Deluxe Ocean", rt.Name);
            Assert.Equal(2, rt.MaxOccupancy);
            Assert.Equal(1200000m, rt.DefaultPricePerNight);

            Assert.Throws<DomainException>(() => new RoomType("dlx", "Deluxe", 2, -1m), "không được nhỏ hơn 0");
            Assert.Throws<DomainException>(() => new RoomType("", "Deluxe", 2, 1000000m), "Mã hạng phòng");
            Assert.Throws<DomainException>(() => new RoomType("dlx", "Deluxe", 0, 1000000m), "lớn hơn 0");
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

            Assert.Throws<DomainException>(() => rt.UpdateInfo("Suite", 0), "lớn hơn 0");
        });

        t.Test("Room: full lifecycle Available -> Occupied -> Dirty -> Available", () =>
        {
            Assert.Throws<DomainException>(() => new Room(Guid.Empty, "101", 1, 1200000m), "hạng phòng");
            Assert.Throws<DomainException>(() => new Room(Guid.NewGuid(), "101", 0, 1200000m), "lớn hơn 0");

            var room = new Room(Guid.NewGuid(), "101", 1, 1200000m);
            Assert.Equal(RoomStatus.Available, room.Status);

            room.CheckIn();
            Assert.Equal(RoomStatus.Occupied, room.Status);
            Assert.Throws<DomainException>(() => room.CheckIn(), "không có sẵn");

            room.CheckOut();
            Assert.Equal(RoomStatus.Dirty, room.Status);
            Assert.Throws<DomainException>(() => room.CheckOut(), "không đang được sử dụng");

            room.MarkAsClean();
            Assert.Equal(RoomStatus.Available, room.Status);
        });

        t.Test("Room: blocks maintenance when Occupied, FinishMaintenance transitions to Dirty -> MarkAsClean -> Available", () =>
        {
            var room = new Room(Guid.NewGuid(), "202", 2, 1800000m);
            room.CheckIn();
            Assert.Throws<DomainException>(() => room.PutUnderMaintenance(), "đang được sử dụng");

            room.CheckOut();
            room.MarkAsClean();
            room.PutUnderMaintenance();
            Assert.Equal(RoomStatus.Maintenance, room.Status);

            room.FinishMaintenance();
            Assert.Equal(RoomStatus.Dirty, room.Status);

            room.MarkAsClean();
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
            Assert.Equal(4, room.Floor);
            Assert.Equal(1950000m, room.BasePricePerNight);
        });

        t.Test("Booking: calculates TotalAmount = nights * PricePerNight, Confirmed 3h hold & Pending 60m hold", () =>
        {
            var nowUtc = new DateTime(2026, 12, 10, 5, 0, 0, DateTimeKind.Utc);
            var checkIn = new DateTime(2026, 12, 11);
            var checkOut = checkIn.AddDays(3);

            var confirmed = new Booking(Guid.NewGuid(), "  Nguyễn Văn A ", " 0909123456 ", checkIn, checkOut, 1200000m, createdAtUtc: nowUtc);
            Assert.Equal("Nguyễn Văn A", confirmed.GuestName);
            Assert.Equal("0909123456", confirmed.GuestPhone);
            Assert.Equal(BookingStatus.Confirmed, confirmed.Status);
            Assert.Equal(3600000m, confirmed.TotalAmount);
            Assert.True(confirmed.BookingCode.StartsWith("BK-", StringComparison.Ordinal));
            Assert.Equal(20, confirmed.BookingCode.Length);

            DateTime expectedStandardUtc = DateTime.SpecifyKind(checkIn.Date.AddHours(7), DateTimeKind.Utc);
            Assert.Equal(expectedStandardUtc.AddHours(3), confirmed.CheckInDeadlineUtc);

            // Pending online booking: giữ chỗ ngắn 60 phút, Confirm() tính lại hạn giữ phòng chuẩn
            var pending = new Booking(Guid.NewGuid(), "Khách Online", "0909123456", checkIn, checkOut, 1200000m, createdAtUtc: nowUtc, initialStatus: BookingStatus.Pending);
            Assert.Equal(BookingStatus.Pending, pending.Status);
            Assert.Equal(nowUtc.AddMinutes(60), pending.CheckInDeadlineUtc);

            pending.ApplyVipBenefits(10m, 3);
            Assert.Equal(nowUtc.AddMinutes(60), pending.CheckInDeadlineUtc); // Vẫn giữ 60m khi đang Pending

            pending.Confirm(nowUtc.AddMinutes(10));
            Assert.Equal(BookingStatus.Confirmed, pending.Status);
            Assert.Equal(expectedStandardUtc.AddHours(6), pending.CheckInDeadlineUtc); // 3h chuẩn + 3h VIP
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

        t.Test("Booking: AddFolioItem(PosCharge & POS Adjustment), CheckOut unpaid guard & Audit timestamps", () =>
        {
            var checkIn = new DateTime(2026, 12, 10);
            var booking = new Booking(Guid.NewGuid(), "Khách VIP", "0909888777", checkIn, checkIn.AddDays(2), 2000000m);

            var checkInUtc = new DateTime(2026, 12, 10, 7, 0, 0, DateTimeKind.Utc);
            booking.CheckInGuest(new DateTime(2026, 12, 10, 14, 0, 0), utcNow: checkInUtc);
            Assert.Equal(checkInUtc, booking.CheckedInAtUtc);

            booking.AddFolioItem(new FolioItem(booking.Id, FolioItemType.PosCharge, "Đơn POS 1", 250000m, "POS-01", "POS"));
            booking.AddFolioItem(new FolioItem(booking.Id, FolioItemType.PosCharge, "Đơn POS 2", 150000m, "POS-02", "POS"));
            booking.AddFolioItem(new FolioItem(booking.Id, FolioItemType.Adjustment, "Điều chỉnh hoàn món POS", -50000m, "POS-ADJ-01", "manager"));
            Assert.Equal(350000m, booking.PosCharges);
            Assert.Equal(4350000m, booking.TotalAmount);

            // Chặn Check-out khi còn dư nợ chưa thanh toán
            Assert.Throws<DomainException>(() => booking.CheckOutGuest(), "chưa thanh toán");

            // Tất toán đủ rồi Check-out thành công
            booking.RecordPayment(new Payment(booking.Id, booking.BalanceDue, PaymentMethod.Cash, PaymentType.Settlement, "letan"));
            var checkOutUtc = new DateTime(2026, 12, 12, 5, 0, 0, DateTimeKind.Utc);
            booking.CheckOutGuest(utcNow: checkOutUtc);
            Assert.Equal(BookingStatus.CheckedOut, booking.Status);
            Assert.Equal(checkOutUtc, booking.CheckedOutAtUtc);
            Assert.Equal(0m, booking.BalanceDue);
        });

        t.Test("Booking: CheckInGuest date window supports Late Arrival (00:30 on CheckOutDate) & guards early/expired check-in", () =>
        {
            var checkIn = new DateTime(2026, 12, 10);
            var checkOut = new DateTime(2026, 12, 11); // Đặt 1 đêm

            var early = new Booking(Guid.NewGuid(), "Khách Đến Sớm", "0909100001", checkIn, checkOut, 1_000_000m);
            Assert.Throws<DomainException>(
                () => early.CheckInGuest(new DateTime(2026, 12, 9, 22, 0, 0)),
                "Chưa đến ngày nhận phòng");
            early.CheckInGuest(new DateTime(2026, 12, 9, 22, 0, 0), allowEarlyCheckIn: true);
            Assert.Equal(BookingStatus.CheckedIn, early.Status);

            // Khách bay delay đến 00:30 rạng sáng ngày CheckOutDate -> hợp lệ (trước 12:00 trưa)
            var lateArrival = new Booking(Guid.NewGuid(), "Khách Bay Trễ", "0909100002", checkIn, checkOut, 1_000_000m);
            lateArrival.CheckInGuest(new DateTime(2026, 12, 11, 0, 30, 0));
            Assert.Equal(BookingStatus.CheckedIn, lateArrival.Status);

            // Quá 12:00 trưa ngày CheckOutDate -> bị chặn trừ khi Manager override
            var tooLate = new Booking(Guid.NewGuid(), "Khách Quá Trễ", "0909100003", checkIn, checkOut, 1_000_000m);
            Assert.Throws<DomainException>(
                () => tooLate.CheckInGuest(new DateTime(2026, 12, 11, 12, 1, 0)),
                "quá thời hạn nhận phòng");
            tooLate.CheckInGuest(new DateTime(2026, 12, 11, 12, 1, 0), allowLateCheckInOverride: true);
            Assert.Equal(BookingStatus.CheckedIn, tooLate.Status);
        });

        t.Test("Booking: Free Upgrade + ShortenStay keeps old PricePerNight (no negative invoice)", () =>
        {
            var checkIn = new DateTime(2026, 12, 10);
            var booking = new Booking(Guid.NewGuid(), "Khách Free Upgrade", "0909111222", checkIn, checkIn.AddDays(2), 1_000_000m);
            booking.CheckInGuest();

            Guid newRoomId = Guid.NewGuid();
            booking.ChangeRoom(newRoomId, "101", "501", 2_500_000m, checkIn, applyPriceDifference: false, "letan", "Nâng hạng miễn phí");
            Assert.Equal(newRoomId, booking.RoomId);
            Assert.Equal(1_000_000m, booking.PricePerNight);
            Assert.Equal(2_000_000m, booking.TotalAmount);

            booking.ShortenStay(checkIn.AddDays(1), 0m, "letan");
            Assert.Equal(1_000_000m, booking.TotalAmount);
        });

        t.Test("Booking: VIP Discount + ChangeRoom + ExtendStay + ShortenStay 2-line Folio math", () =>
        {
            var checkIn = new DateTime(2026, 12, 10);
            var booking = new Booking(Guid.NewGuid(), "Khách VIP Toán Học", "0909333444", checkIn, checkIn.AddDays(3), 1_000_000m);

            booking.ApplyVipBenefits(10m);
            Assert.Equal(10m, booking.VipDiscountPercent);
            Assert.Equal(2_700_000m, booking.TotalAmount);

            booking.CheckInGuest();

            booking.ChangeRoom(Guid.NewGuid(), "101", "301", 1_500_000m, checkIn, applyPriceDifference: true, "letan", "Nâng hạng Suite");
            Assert.Equal(1_500_000m, booking.PricePerNight);
            Assert.Equal(4_050_000m, booking.TotalAmount);

            booking.ExtendStay(checkIn.AddDays(4), "letan");
            Assert.Equal(5_400_000m, booking.TotalAmount);

            booking.ShortenStay(checkIn.AddDays(2), 0m, "letan");
            Assert.Equal(2_700_000m, booking.TotalAmount);

            var lastTwo = booking.FolioItems.TakeLast(2).ToList();
            Assert.Equal(FolioItemType.Adjustment, lastTwo[0].Type);
            Assert.Equal(300_000m, lastTwo[0].Amount);
            Assert.Equal(FolioItemType.Adjustment, lastTwo[1].Type);
            Assert.Equal(-3_000_000m, lastTwo[1].Amount);

            var highVip = new Booking(Guid.NewGuid(), "VIP 40%", "0909444555", checkIn, checkIn.AddDays(3), 1_000_000m);
            highVip.ApplyVipBenefits(40m);
            highVip.CheckInGuest();
            highVip.ShortenStay(checkIn.AddDays(1), 0m, "letan");
            Assert.Equal(600_000m, highVip.TotalAmount);
        });

        t.Test("Booking: ExtendHold enforces 60-minute max cumulative extension & Pending/Confirmed status", () =>
        {
            var checkIn = DateTime.UtcNow.Date.AddDays(1);
            var booking = new Booking(Guid.NewGuid(), "Khách Trễ", "0912345678", checkIn, checkIn.AddDays(1), 1000000m);
            DateTime originalDeadline = booking.CheckInDeadlineUtc;

            booking.ExtendHold(30, "Kẹt xe sân bay");
            Assert.Equal(30, booking.HoldExtensionMinutes);
            Assert.Equal(originalDeadline.AddMinutes(30), booking.CheckInDeadlineUtc);
            Assert.Equal("Kẹt xe sân bay", booking.HoldNote);

            booking.ExtendHold(30);
            Assert.Equal(60, booking.HoldExtensionMinutes);
            Assert.Equal(originalDeadline.AddMinutes(60), booking.CheckInDeadlineUtc);

            Assert.Throws<DomainException>(() => booking.ExtendHold(1), "tối đa 60 phút");

            booking.CheckInGuest();
            Assert.Throws<DomainException>(() => booking.ExtendHold(10), "Confirmed");
        });

        t.Test("Booking: CancelAsNoShow transitions unpaid expired booking to NoShow & protects PaidAmount/PendingDepositAmount", () =>
        {
            var checkIn = DateTime.UtcNow.Date.AddDays(1);

            var noShow = new Booking(Guid.NewGuid(), "Khách NoShow", "0911111111", checkIn, checkIn.AddDays(1), 1000000m);
            noShow.ExtendHold(15, "Ghi chú lễ tân");
            noShow.CancelAsNoShow();
            Assert.Equal(BookingStatus.NoShow, noShow.Status);
            Assert.NotNull(noShow.CancelledAtUtc);
            Assert.Contains("Ghi chú lễ tân", noShow.HoldNote);
            Assert.Contains("No-show", noShow.HoldNote);

            // Đã đặt cọc xác minh (PaidAmount > 0) -> KHÔNG được chuyển NoShow
            var paidBooking = new Booking(Guid.NewGuid(), "Khách Đã Cọc", "0911111112", checkIn, checkIn.AddDays(1), 1000000m);
            paidBooking.RecordPayment(new Payment(paidBooking.Id, 300000m, PaymentMethod.VietQr, PaymentType.Deposit, "letan"));
            paidBooking.CancelAsNoShow();
            Assert.Equal(BookingStatus.Confirmed, paidBooking.Status);

            // Đang có cọc chờ xác minh (PendingDepositAmount > 0) -> KHÔNG được chuyển NoShow
            var pendingDepositBooking = new Booking(Guid.NewGuid(), "Khách Chờ Đối Soát", "0911111113", checkIn, checkIn.AddDays(1), 1000000m, initialStatus: BookingStatus.Pending);
            pendingDepositBooking.RecordPayment(new Payment(pendingDepositBooking.Id, 300000m, PaymentMethod.VietQr, PaymentType.Deposit, "guest-online", status: PaymentStatus.PendingVerification));
            pendingDepositBooking.CancelAsNoShow();
            Assert.Equal(BookingStatus.Pending, pendingDepositBooking.Status);

            var checkedIn = new Booking(Guid.NewGuid(), "Khách Đã Tới", "0922222222", checkIn, checkIn.AddDays(1), 1000000m);
            checkedIn.CheckInGuest();
            checkedIn.CancelAsNoShow();
            Assert.Equal(BookingStatus.CheckedIn, checkedIn.Status);
        });

        t.Test("Payment Verification: PendingVerification does not inflate PaidAmount; Verify auto-confirms Pending; Reject clears PendingDepositAmount", () =>
        {
            var checkIn = new DateTime(2026, 12, 15);
            var booking = new Booking(Guid.NewGuid(), "Khách VietQR", "0909777888", checkIn, checkIn.AddDays(2), 1_000_000m, initialStatus: BookingStatus.Pending);

            var pendingPayment = new Payment(booking.Id, 600_000m, PaymentMethod.VietQr, PaymentType.Deposit, "guest-online", status: PaymentStatus.PendingVerification);
            booking.RecordPayment(pendingPayment);
            Assert.Equal(0m, booking.PaidAmount);
            Assert.Equal(600_000m, booking.PendingDepositAmount);
            Assert.Equal(2_000_000m, booking.BalanceDue);

            // Từ chối giao dịch giả -> PendingDepositAmount về 0, Booking vẫn Pending
            booking.RejectPayment(pendingPayment.Id, "letan01", "Chưa nhận được tiền");
            Assert.Equal(PaymentStatus.Rejected, pendingPayment.Status);
            Assert.Equal(0m, booking.PendingDepositAmount);
            Assert.Equal(BookingStatus.Pending, booking.Status);

            // Khách khai báo lại giao dịch thật -> Lễ tân xác minh -> PaidAmount = 600k & auto Confirm
            var realPayment = new Payment(booking.Id, 600_000m, PaymentMethod.VietQr, PaymentType.Deposit, "guest-online", transactionRef: "FT999", status: PaymentStatus.PendingVerification);
            booking.RecordPayment(realPayment);
            booking.VerifyPayment(realPayment.Id, "letan01");
            Assert.Equal(PaymentStatus.Verified, realPayment.Status);
            Assert.Equal("letan01", realPayment.VerifiedBy);
            Assert.Equal(600_000m, booking.PaidAmount);
            Assert.Equal(0m, booking.PendingDepositAmount);
            Assert.Equal(1_400_000m, booking.BalanceDue);
            Assert.Equal(BookingStatus.Confirmed, booking.Status);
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

        t.Test("Guest & Booking Occupancy: normalizes +84 phone, validates CCCD/Passport and guards guest count", () =>
        {
            var guest = new Guest("  Trần Minh Khuê  ", "+84 909-123-456", "  KHUE@Example.com ");
            Assert.Equal("Trần Minh Khuê", guest.FullName);
            Assert.Equal("0909123456", guest.Phone);
            Assert.Equal("khue@example.com", guest.Email);
            Assert.Null(guest.IdentityType);
            Assert.Null(guest.IdentityNumber);
            Assert.Equal("VN", guest.Nationality);

            Assert.Throws<DomainException>(
                () => guest.UpdateIdentity(IdentityType.Cccd, "   "),
                "CCCD/Hộ chiếu");

            guest.UpdateIdentity(IdentityType.Passport, " b8899001 ", " us ");
            Assert.Equal(IdentityType.Passport, guest.IdentityType);
            Assert.Equal("B8899001", guest.IdentityNumber);
            Assert.Equal("US", guest.Nationality);

            guest.UpdateProfile(
                guest.FullName,
                guest.Phone,
                guest.Email,
                guest.IdentityType,
                guest.IdentityNumber,
                guest.Nationality,
                guest.DateOfBirth,
                isVip: true,
                guest.Notes);
            Assert.True(guest.IsVip);

            var checkIn = DateTime.UtcNow.Date.AddDays(1);
            Assert.Throws<DomainException>(
                () => new Booking(Guid.NewGuid(), "Khách", "0909123456", checkIn, checkIn.AddDays(1), 1000000m, adults: 0),
                "người lớn");
            Assert.Throws<DomainException>(
                () => new Booking(Guid.NewGuid(), "Khách", "0909123456", checkIn, checkIn.AddDays(1), 1000000m, adults: 2, children: -1),
                "trẻ em");
        });

        t.Test("Folio & Payment Domain Rules: auto RoomCharge, Discount sign, BalanceDue & Refund guard", () =>
        {
            var checkIn = DateTime.UtcNow.Date.AddDays(1);
            var booking = new Booking(Guid.NewGuid(), "Nguyễn Thanh Tùng", "0909555666", checkIn, checkIn.AddDays(2), 1500000m);

            Assert.Equal(1, booking.FolioItems.Count);
            Assert.Equal(3000000m, booking.TotalAmount);
            Assert.Equal(3000000m, booking.BalanceDue);

            Assert.Throws<DomainException>(
                () => new FolioItem(booking.Id, FolioItemType.Discount, "Giảm sai dấu", 100000m, createdBy: "admin"));

            booking.AddFolioItem(new FolioItem(booking.Id, FolioItemType.Minibar, "2 nước suối + snack", 200000m, createdBy: "letan"));
            booking.AddFolioItem(new FolioItem(booking.Id, FolioItemType.Discount, "Ưu đãi khách VIP", -300000m, createdBy: "manager"));
            Assert.Equal(2900000m, booking.TotalAmount);

            Assert.Throws<DomainException>(
                () => booking.AddFolioItem(new FolioItem(booking.Id, FolioItemType.Discount, "Giảm quá lố", -5000000m, createdBy: "admin")),
                "âm");

            booking.RecordPayment(new Payment(booking.Id, 1000000m, PaymentMethod.VietQr, PaymentType.Deposit, "letan", "Cọc trước"));
            Assert.Equal(1000000m, booking.PaidAmount);
            Assert.Equal(1900000m, booking.BalanceDue);

            // Chặn thanh toán vượt quá số dư
            Assert.Throws<DomainException>(
                () => booking.RecordPayment(new Payment(booking.Id, 2000000m, PaymentMethod.Cash, PaymentType.Settlement, "letan")),
                "vượt quá");

            Assert.Throws<DomainException>(
                () => booking.RecordPayment(new Payment(booking.Id, 1500000m, PaymentMethod.Cash, PaymentType.Refund, "letan")),
                "vượt quá");

            booking.CancelBooking();
            Assert.NotNull(booking.CancelledAtUtc);
            Assert.Throws<DomainException>(
                () => booking.RecordPayment(new Payment(booking.Id, 500000m, PaymentMethod.Cash, PaymentType.Settlement, "letan")),
                "đã hủy");

            booking.RecordPayment(new Payment(booking.Id, 1000000m, PaymentMethod.BankTransfer, PaymentType.Refund, "manager", "Hoàn cọc hủy đơn"));
            Assert.Equal(0m, booking.PaidAmount);
        });

        t.Test("PromoCode Domain Rules: Percent cap, FixedAmount, Expiry, MaxUses & MinOrder guards", () =>
        {
            DateTime now = new(2026, 12, 10, 10, 0, 0, DateTimeKind.Utc);
            var percentPromo = new PromoCode(
                "summer15", "Giảm 15% tối đa 300k", DiscountType.Percent, 15m, 300_000m, 1_000_000m,
                now.AddDays(-1), now.AddDays(10), maxUses: 2);

            Assert.Equal("SUMMER15", percentPromo.Code);
            Assert.Equal(300_000m, percentPromo.CalculateDiscount(3_000_000m, now));
            Assert.Equal(150_000m, percentPromo.Redeem(1_000_000m, now));
            Assert.Equal(1, percentPromo.CurrentUses);

            Assert.Throws<DomainException>(() => percentPromo.CalculateDiscount(500_000m, now), "tối thiểu");
            Assert.Throws<DomainException>(() => percentPromo.CalculateDiscount(2_000_000m, now.AddDays(11)), "hết hạn");

            percentPromo.Redeem(1_000_000m, now);
            Assert.Throws<DomainException>(() => percentPromo.Redeem(1_000_000m, now), "hết lượt");

            var fixedPromo = new PromoCode(
                "WELCOME200K", "Giảm 200k", DiscountType.FixedAmount, 200_000m, null, 0m,
                now.AddDays(-1), now.AddDays(5));
            Assert.Equal(150_000m, fixedPromo.CalculateDiscount(150_000m, now));
        });

        return Task.CompletedTask;
    }
}
