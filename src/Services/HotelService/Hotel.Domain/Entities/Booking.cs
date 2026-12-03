using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class Booking : BaseEntity
    {
        public Guid RoomId { get; private set; }
        public Guid? GuestId { get; private set; } = null;
        public string BookingCode { get; private set; } = string.Empty;
        public string GuestName { get; private set; } = string.Empty;
        public string GuestPhone { get; private set; } = string.Empty;
        public DateTime CheckInDate { get; private set; }
        public DateTime CheckOutDate { get; private set; }
        public int Adults { get; private set; } = 1;
        public int Children { get; private set; } = 0;
        public string? SpecialRequests { get; private set; } = null;
        public decimal PricePerNight { get; private set; }
        public decimal VipDiscountPercent { get; private set; }
        public decimal TotalAmount { get; private set; }
        public BookingStatus Status { get; private set; }
        public byte[] RowVersion { get; private set; } = Array.Empty<byte>();
        public decimal PosCharges { get; private set; }
        public DateTime CheckInDeadlineUtc { get; private set; }
        public int HoldExtensionMinutes { get; private set; }
        public string? HoldNote { get; private set; }
        public DateTime? CheckedInAtUtc { get; private set; }
        public DateTime? CheckedOutAtUtc { get; private set; }
        public DateTime? CancelledAtUtc { get; private set; }
        public Room? Room { get; private set; }
        public Guest? Guest { get; private set; }
        public decimal PaidAmount { get; private set; }
        public decimal BalanceDue => TotalAmount - PaidAmount;
        public decimal PendingDepositAmount => _payments
            .Where(p => !p.IsDeleted && p.Status == PaymentStatus.PendingVerification)
            .Sum(p => p.Amount);

        private readonly List<FolioItem> _folioItems = new();
        public IReadOnlyCollection<FolioItem> FolioItems => _folioItems.AsReadOnly();
        private readonly List<Payment> _payments = new();
        public IReadOnlyCollection<Payment> Payments => _payments.AsReadOnly();

        private Booking() { }

        public Booking(
            Guid roomId,
            string guestName,
            string guestPhone,
            DateTime checkInDate,
            DateTime checkOutDate,
            decimal pricePerNight,
            int adults = 1,
            int children = 0,
            string? specialRequests = null,
            Guid? guestId = null,
            DateTime? createdAtUtc = null,
            BookingStatus initialStatus = BookingStatus.Confirmed)
        {
            if (string.IsNullOrWhiteSpace(guestName)) throw new DomainException("Tên khách hàng không được để trống.");
            if (string.IsNullOrWhiteSpace(guestPhone)) throw new DomainException("Số điện thoại khách hàng không được để trống.");
            if (roomId == Guid.Empty) throw new DomainException("Mã phòng không hợp lệ.");
            if (initialStatus != BookingStatus.Confirmed && initialStatus != BookingStatus.Pending)
                throw new DomainException("Trạng thái khởi tạo đơn đặt phòng chỉ được là Pending hoặc Confirmed.");

            DateTime normalizedCheckIn = DateTime.SpecifyKind(checkInDate.Date, DateTimeKind.Utc);
            DateTime normalizedCheckOut = DateTime.SpecifyKind(checkOutDate.Date, DateTimeKind.Utc);
            int nights = (normalizedCheckOut - normalizedCheckIn).Days;
            if (nights <= 0) throw new DomainException("Ngày trả phòng phải lớn hơn ngày nhận phòng.");
            if (pricePerNight < 0) throw new DomainException("Giá mỗi đêm không được nhỏ hơn 0.");
            if (adults < 1) throw new DomainException("Số lượng người lớn phải ít nhất là 1.");
            if (children < 0) throw new DomainException("Số lượng trẻ em không được nhỏ hơn 0.");

            DateTime nowUtc = createdAtUtc.HasValue
                ? DateTime.SpecifyKind(createdAtUtc.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;

            CreatedAt = nowUtc;
            BookingCode = $"BK-{nowUtc:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
            RoomId = roomId;
            GuestId = guestId.HasValue && guestId.Value != Guid.Empty ? guestId : null;
            GuestName = guestName.Trim();
            GuestPhone = guestPhone.Trim();
            CheckInDate = normalizedCheckIn;
            CheckOutDate = normalizedCheckOut;
            Adults = adults;
            Children = children;
            SpecialRequests = string.IsNullOrWhiteSpace(specialRequests) ? null : specialRequests.Trim();
            PricePerNight = pricePerNight;
            VipDiscountPercent = 0m;
            Status = initialStatus;
            HoldExtensionMinutes = 0;

            if (initialStatus == BookingStatus.Pending)
            {
                // Đơn đặt trực tuyến (Pending) chưa cọc chỉ giữ chỗ ngắn 60 phút để chống Inventory DoS
                CheckInDeadlineUtc = nowUtc.AddMinutes(60);
            }
            else
            {
                // Đơn đã xác nhận: 14:00 giờ VN (07:00 UTC) hoặc thời điểm tạo đơn nếu đặt muộn hơn, cộng 3 tiếng giữ phòng
                CheckInDeadlineUtc = CalculateConfirmedDeadlineUtc(normalizedCheckIn, nowUtc, extraVipHours: 0, holdExtensionMinutes: 0);
            }

            decimal roomTotal = nights * pricePerNight;
            TotalAmount = roomTotal;
            _folioItems.Add(new FolioItem(
                Id,
                FolioItemType.RoomCharge,
                $"Tiền phòng ({nights} đêm)",
                roomTotal,
                createdBy: "System"));
        }

        private static DateTime CalculateConfirmedDeadlineUtc(
            DateTime normalizedCheckInDate,
            DateTime referenceUtc,
            int extraVipHours,
            int holdExtensionMinutes)
        {
            DateTime standardCheckInUtc = DateTime.SpecifyKind(normalizedCheckInDate.Date.AddHours(7), DateTimeKind.Utc);
            DateTime baseStartUtc = standardCheckInUtc > referenceUtc ? standardCheckInUtc : referenceUtc;
            return baseStartUtc.AddHours(3 + extraVipHours).AddMinutes(holdExtensionMinutes);
        }

        public void Confirm(DateTime? utcNow = null)
        {
            if (Status != BookingStatus.Pending)
                throw new DomainException("Chỉ có thể xác nhận đơn đặt phòng đang ở trạng thái chờ xác nhận (Pending).");

            DateTime nowUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;

            Status = BookingStatus.Confirmed;
            int vipExtraHours = VipDiscountPercent > 0m ? 3 : 0;
            CheckInDeadlineUtc = CalculateConfirmedDeadlineUtc(CheckInDate, nowUtc, vipExtraHours, HoldExtensionMinutes);
            MarkAsUpdated();
        }

        public void CheckInGuest(
            DateTime? currentHotelLocalNow = null,
            bool allowEarlyCheckIn = false,
            bool allowLateCheckInOverride = false,
            DateTime? utcNow = null)
        {
            if (Status != BookingStatus.Confirmed)
                throw new DomainException("Chỉ có thể nhận khách cho các đặt phòng đã xác nhận (Confirmed).");

            if (currentHotelLocalNow.HasValue)
            {
                DateTime localNow = currentHotelLocalNow.Value;
                if (!allowEarlyCheckIn && localNow.Date < CheckInDate.Date)
                {
                    throw new DomainException(
                        $"Chưa đến ngày nhận phòng ({CheckInDate:dd/MM/yyyy}). Vui lòng bật tùy chọn nhận phòng sớm nếu được quản lý phê duyệt.");
                }

                // Hỗ trợ khách bay trễ (Late Arrival) nhận phòng rạng sáng ngày Check-out, miễn trước 12:00 trưa giờ check-out tiêu chuẩn
                DateTime standardCheckOutCutoff = CheckOutDate.Date.AddHours(12);
                if (!allowLateCheckInOverride && localNow >= standardCheckOutCutoff)
                {
                    throw new DomainException(
                        $"Đã quá thời hạn nhận phòng tiêu chuẩn (trước 12:00 ngày trả phòng {CheckOutDate:dd/MM/yyyy}).");
                }
            }

            Status = BookingStatus.CheckedIn;
            CheckedInAtUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;
            MarkAsUpdated();
        }

        public void CheckOutGuest(bool allowUnpaidBalance = false, DateTime? utcNow = null)
        {
            if (Status != BookingStatus.CheckedIn)
                throw new DomainException("Chỉ có thể làm thủ tục Check-out cho đơn đặt phòng đang ở trạng thái Checked-In.");

            if (!allowUnpaidBalance)
            {
                if (PendingDepositAmount > 0m)
                {
                    throw new DomainException(
                        $"Đơn đặt phòng đang có giao dịch đặt cọc chờ xác minh ({PendingDepositAmount:N0}đ). Vui lòng xác nhận hoặc từ chối giao dịch trước khi trả phòng.");
                }

                if (BalanceDue > 0m)
                {
                    throw new DomainException(
                        $"Khách vẫn còn dư nợ chưa thanh toán ({BalanceDue:N0}đ). Vui lòng tất toán hoặc chọn phương thức thanh toán trước khi trả phòng.");
                }

                if (BalanceDue < 0m)
                {
                    throw new DomainException(
                        $"Khách đang thanh toán dư ({Math.Abs(BalanceDue):N0}đ). Vui lòng hoàn tiền thừa trước khi trả phòng.");
                }
            }

            Status = BookingStatus.CheckedOut;
            CheckedOutAtUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;
            MarkAsUpdated();
        }

        public void CancelBooking(DateTime? utcNow = null)
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.Pending)
                throw new DomainException("Chỉ có thể hủy các đơn đặt phòng chưa nhận phòng.");
            Status = BookingStatus.Cancelled;
            CancelledAtUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;
            MarkAsUpdated();
        }

        public void ExtendHold(int additionalMinutes, string? note = null)
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.Pending)
                throw new DomainException("Chỉ có thể gia hạn giữ phòng cho đơn đang chờ xác nhận hoặc chờ nhận phòng (Pending/Confirmed).");
            if (additionalMinutes <= 0 || additionalMinutes > 60)
                throw new DomainException("Thời gian gia hạn mỗi lần phải từ 1 đến 60 phút.");
            if (HoldExtensionMinutes + additionalMinutes > 60)
                throw new DomainException($"Chỉ được giữ phòng trễ tối đa 60 phút (đã gia hạn {HoldExtensionMinutes} phút).");

            HoldExtensionMinutes += additionalMinutes;
            CheckInDeadlineUtc = CheckInDeadlineUtc.AddMinutes(additionalMinutes);
            if (!string.IsNullOrWhiteSpace(note))
                HoldNote = note.Trim();
            MarkAsUpdated();
        }

        public void CancelAsNoShow(DateTime? utcNow = null)
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.Pending) return;
            // Bảo vệ tuyệt đối các đơn đã cọc hoặc đang có khoản cọc online chờ lễ tân xác minh
            if (PaidAmount > 0m || PendingDepositAmount > 0m) return;

            string autoNote = Status == BookingStatus.Pending
                ? "Tự động chuyển No-show do hết hạn giữ chỗ 60 phút chưa xác nhận"
                : "Tự động chuyển No-show do quá hạn nhận phòng 3 tiếng";

            Status = BookingStatus.NoShow;
            CancelledAtUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;

            string combinedNote = string.IsNullOrWhiteSpace(HoldNote)
                ? autoNote
                : $"{HoldNote} | {autoNote}";
            HoldNote = combinedNote.Length <= 250 ? combinedNote : combinedNote[..250];
            MarkAsUpdated();
        }

        public void AssignGuest(Guid guestId)
        {
            if (guestId == Guid.Empty) throw new DomainException("Mã khách hàng không hợp lệ.");
            GuestId = guestId;
            MarkAsUpdated();
        }

        public void AddFolioItem(FolioItem item)
        {
            if (item is null || item.BookingId != Id)
                throw new DomainException("Khoản mục Folio không hợp lệ hoặc không thuộc đơn đặt phòng này.");
            if (Status == BookingStatus.Cancelled || Status == BookingStatus.CheckedOut || Status == BookingStatus.NoShow)
                throw new DomainException("Không thể thêm khoản mục Folio cho đơn đặt phòng đã hủy, No-show hoặc đã trả phòng.");

            if (TotalAmount + item.Amount < 0)
                throw new DomainException("Tổng hóa đơn không được giảm xuống âm.");

            TotalAmount += item.Amount;
            if (item.Type == FolioItemType.PosCharge)
            {
                PosCharges += item.Amount;
            }
            else if (item.Type == FolioItemType.Adjustment
                && !string.IsNullOrWhiteSpace(item.ReferenceCode)
                && item.ReferenceCode.StartsWith("POS-", StringComparison.OrdinalIgnoreCase))
            {
                PosCharges = Math.Max(0m, PosCharges + item.Amount);
            }

            _folioItems.Add(item);
            MarkAsUpdated();
        }

        public void RecordPayment(Payment payment)
        {
            if (payment is null || payment.BookingId != Id)
                throw new DomainException("Giao dịch thanh toán không hợp lệ hoặc không thuộc đơn đặt phòng này.");

            if (payment.Type == PaymentType.Refund)
            {
                if (payment.Status != PaymentStatus.Verified)
                    throw new DomainException("Giao dịch hoàn tiền phải ở trạng thái đã xác minh (Verified).");
                if (payment.Amount > PaidAmount)
                    throw new DomainException("Số tiền hoàn trả không được vượt quá số tiền khách đã thanh toán.");
                PaidAmount -= payment.Amount;
            }
            else
            {
                if (Status == BookingStatus.Cancelled || Status == BookingStatus.NoShow)
                {
                    throw new DomainException("Đơn đặt phòng đã hủy hoặc No-show không thể thu thêm tiền, chỉ được hoàn tiền (Refund).");
                }

                if (payment.Status == PaymentStatus.PendingVerification)
                {
                    decimal remainingAllowed = BalanceDue - PendingDepositAmount;
                    if (remainingAllowed <= 0m)
                        throw new DomainException("Đơn đặt phòng đã đủ tiền thanh toán hoặc đã có khoản cọc chờ xác minh tương đương số dư.");
                    if (payment.Amount > remainingAllowed)
                        throw new DomainException(
                            $"Số tiền đặt cọc chờ xác minh ({payment.Amount:N0}đ) không được vượt quá phần dư chưa khai báo ({remainingAllowed:N0}đ).");
                }
                else if (payment.Status == PaymentStatus.Verified)
                {
                    if (payment.Amount > BalanceDue)
                        throw new DomainException(
                            $"Số tiền thanh toán ({payment.Amount:N0}đ) không được vượt quá số dư cần thanh toán ({BalanceDue:N0}đ).");
                    PaidAmount += payment.Amount;
                }
            }

            _payments.Add(payment);
            MarkAsUpdated();
        }

        public Payment VerifyPayment(Guid paymentId, string verifiedBy, DateTime? utcNow = null)
        {
            if (Status == BookingStatus.Cancelled || Status == BookingStatus.NoShow)
                throw new DomainException("Không thể xác minh thanh toán cho đơn đặt phòng đã hủy hoặc No-show.");

            var payment = _payments.FirstOrDefault(p => !p.IsDeleted && p.Id == paymentId)
                ?? throw new DomainException("Không tìm thấy giao dịch thanh toán cần xác minh.");

            if (payment.Status != PaymentStatus.PendingVerification)
                throw new DomainException("Giao dịch thanh toán này không ở trạng thái chờ xác minh.");

            if (payment.Amount > BalanceDue)
                throw new DomainException(
                    $"Số tiền giao dịch ({payment.Amount:N0}đ) vượt quá số dư hiện tại của hóa đơn ({BalanceDue:N0}đ).");

            payment.Verify(verifiedBy, utcNow);
            PaidAmount += payment.Amount;

            // Khi xác nhận cọc thành công cho đơn Pending -> tự động chuyển sang Confirmed & tính lại hạn giữ phòng chuẩn
            if (Status == BookingStatus.Pending)
            {
                Confirm(utcNow);
            }
            else
            {
                MarkAsUpdated();
            }

            return payment;
        }

        public Payment RejectPayment(Guid paymentId, string rejectedBy, string? reason = null, DateTime? utcNow = null)
        {
            var payment = _payments.FirstOrDefault(p => !p.IsDeleted && p.Id == paymentId)
                ?? throw new DomainException("Không tìm thấy giao dịch thanh toán cần từ chối.");

            payment.Reject(rejectedBy, reason, utcNow);
            MarkAsUpdated();
            return payment;
        }

        public void ChangeRoom(
            Guid newRoomId,
            string oldRoomNumber,
            string newRoomNumber,
            decimal newPricePerNight,
            DateTime effectiveDate,
            bool applyPriceDifference,
            string performedBy,
            string? reason = null)
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.CheckedIn)
                throw new DomainException("Chỉ có thể đổi phòng cho đơn đang chờ nhận phòng hoặc đang lưu trú.");
            if (newRoomId == Guid.Empty)
                throw new DomainException("Mã phòng mới không hợp lệ.");
            if (newRoomId == RoomId)
                throw new DomainException("Phòng mới phải khác phòng hiện tại.");
            if (newPricePerNight < 0)
                throw new DomainException("Giá phòng mới không được nhỏ hơn 0.");

            decimal oldPrice = PricePerNight;
            string staff = string.IsNullOrWhiteSpace(performedBy) ? "System" : performedBy.Trim();
            int remainingNights = Math.Max(0, (CheckOutDate.Date - effectiveDate.Date).Days);

            if (applyPriceDifference && remainingNights > 0 && newPricePerNight != oldPrice)
            {
                decimal priceDiff = remainingNights * (newPricePerNight - oldPrice);
                string reasonText = string.IsNullOrWhiteSpace(reason) ? string.Empty : $" ({reason.Trim()})";
                string desc = $"Chênh lệch đổi phòng P.{oldRoomNumber} → P.{newRoomNumber} ({remainingNights} đêm){reasonText}";

                decimal vipDiff = VipDiscountPercent > 0m
                    ? Math.Round(Math.Abs(priceDiff) * (VipDiscountPercent / 100m), 0)
                    : 0m;

                if (priceDiff < 0 && vipDiff > 0)
                {
                    AddFolioItem(new FolioItem(
                        Id,
                        FolioItemType.Adjustment,
                        $"Hoàn ngược ưu đãi VIP (-{VipDiscountPercent:0}%) theo đổi phòng ({remainingNights} đêm)",
                        vipDiff,
                        referenceCode: $"VIP{VipDiscountPercent:0}",
                        createdBy: staff));
                }

                AddFolioItem(new FolioItem(
                    Id,
                    FolioItemType.Adjustment,
                    desc,
                    priceDiff,
                    createdBy: staff));

                if (priceDiff > 0 && vipDiff > 0)
                {
                    AddFolioItem(new FolioItem(
                        Id,
                        FolioItemType.Discount,
                        $"Ưu đãi khách hàng VIP (-{VipDiscountPercent:0}%) phần chênh lệch đổi phòng",
                        -vipDiff,
                        referenceCode: $"VIP{VipDiscountPercent:0}",
                        createdBy: staff));
                }
            }

            RoomId = newRoomId;
            if (applyPriceDifference)
            {
                PricePerNight = newPricePerNight;
            }
            MarkAsUpdated();
        }

        public int ExtendStay(DateTime newCheckOutDate, string performedBy)
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.CheckedIn)
                throw new DomainException("Chỉ có thể gia hạn lưu trú cho đơn chưa trả phòng hoặc chưa hủy.");

            DateTime normalizedNewCheckOut = DateTime.SpecifyKind(newCheckOutDate.Date, DateTimeKind.Utc);
            int addedNights = (normalizedNewCheckOut - CheckOutDate.Date).Days;
            if (addedNights <= 0)
                throw new DomainException("Ngày trả phòng mới phải lớn hơn ngày trả phòng hiện tại ít nhất 1 đêm.");

            string staff = string.IsNullOrWhiteSpace(performedBy) ? "System" : performedBy.Trim();
            decimal addedAmount = addedNights * PricePerNight;

            AddFolioItem(new FolioItem(
                Id,
                FolioItemType.RoomCharge,
                $"Gia hạn lưu trú thêm {addedNights} đêm (đến {normalizedNewCheckOut:dd/MM/yyyy})",
                addedAmount,
                createdBy: staff));

            if (VipDiscountPercent > 0m && addedAmount > 0m)
            {
                decimal vipExtraDiscount = Math.Round(addedAmount * (VipDiscountPercent / 100m), 0);
                if (vipExtraDiscount > 0m)
                {
                    AddFolioItem(new FolioItem(
                        Id,
                        FolioItemType.Discount,
                        $"Ưu đãi khách hàng VIP (-{VipDiscountPercent:0}%) cho {addedNights} đêm gia hạn",
                        -vipExtraDiscount,
                        referenceCode: $"VIP{VipDiscountPercent:0}",
                        createdBy: staff));
                }
            }

            CheckOutDate = normalizedNewCheckOut;
            MarkAsUpdated();
            return addedNights;
        }

        public int ShortenStay(DateTime actualCheckOutDate, decimal penaltyAmount, string performedBy)
        {
            if (Status != BookingStatus.CheckedIn)
                throw new DomainException("Chỉ có thể làm thủ tục trả phòng sớm cho đơn đang ở trạng thái Checked-In.");
            if (penaltyAmount < 0)
                throw new DomainException("Phí trả phòng sớm không được âm.");

            DateTime effectiveCheckOut = actualCheckOutDate.Date <= CheckInDate.Date
                ? CheckInDate.Date.AddDays(1)
                : actualCheckOutDate.Date;

            int reducedNights = (CheckOutDate.Date - effectiveCheckOut).Days;
            if (reducedNights <= 0)
                throw new DomainException("Ngày trả phòng thực tế phải sớm hơn ngày trả phòng dự kiến ít nhất 1 đêm.");

            string staff = string.IsNullOrWhiteSpace(performedBy) ? "System" : performedBy.Trim();
            decimal grossRoomCredit = reducedNights * PricePerNight;

            if (grossRoomCredit > 0m)
            {
                if (VipDiscountPercent > 0m)
                {
                    decimal vipReversal = Math.Round(grossRoomCredit * (VipDiscountPercent / 100m), 0);
                    if (vipReversal > 0m)
                    {
                        AddFolioItem(new FolioItem(
                            Id,
                            FolioItemType.Adjustment,
                            $"Hoàn ngược ưu đãi VIP (-{VipDiscountPercent:0}%) cho {reducedNights} đêm trả sớm",
                            vipReversal,
                            referenceCode: $"VIP{VipDiscountPercent:0}",
                            createdBy: staff));
                    }
                }

                AddFolioItem(new FolioItem(
                    Id,
                    FolioItemType.Adjustment,
                    $"Điều chỉnh giảm tiền phòng trả sớm ({reducedNights} đêm chưa lưu trú)",
                    -grossRoomCredit,
                    createdBy: staff));
            }

            if (penaltyAmount > 0m)
            {
                AddFolioItem(new FolioItem(
                    Id,
                    FolioItemType.Adjustment,
                    "Phí trả phòng sớm theo chính sách",
                    penaltyAmount,
                    createdBy: staff));
            }

            CheckOutDate = DateTime.SpecifyKind(effectiveCheckOut, DateTimeKind.Utc);
            MarkAsUpdated();
            return reducedNights;
        }

        public void ApplyVipBenefits(decimal discountPercent = 10m, int extraHoldHours = 3)
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.Pending) return;
            if (discountPercent <= 0 || discountPercent > 50)
                throw new DomainException("Tỷ lệ giảm giá VIP phải trong khoảng từ 1% đến 50%.");

            string vipRefCode = $"VIP{discountPercent:0}";
            if (VipDiscountPercent > 0m || _folioItems.Any(i => i.ReferenceCode == vipRefCode || i.ReferenceCode == "VIP10"))
                return;

            VipDiscountPercent = discountPercent;

            // Chỉ cộng +3h giữ phòng vào deadline khi đơn đã Confirmed; đơn Pending giữ ngắn 60 phút và sẽ tự cộng +3h khi Confirm()
            if (Status == BookingStatus.Confirmed && extraHoldHours > 0)
            {
                CheckInDeadlineUtc = CheckInDeadlineUtc.AddHours(extraHoldHours);
            }

            int nights = Math.Max(1, (CheckOutDate.Date - CheckInDate.Date).Days);
            decimal roomBase = PricePerNight * nights;
            decimal discount = Math.Round(roomBase * (discountPercent / 100m), 0);

            if (discount > 0)
            {
                AddFolioItem(new FolioItem(
                    Id,
                    FolioItemType.Discount,
                    $"Ưu đãi khách hàng VIP (-{discountPercent:0}% tiền phòng)",
                    -discount,
                    referenceCode: vipRefCode,
                    createdBy: "System"));
            }
            else
            {
                MarkAsUpdated();
            }
        }
    }
}
