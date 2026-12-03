using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class Payment : BaseEntity
    {
        public Guid BookingId { get; private set; }
        public decimal Amount { get; private set; }
        public PaymentMethod Method { get; private set; }
        public PaymentType Type { get; private set; }
        public PaymentStatus Status { get; private set; } = PaymentStatus.Verified;
        public string? TransactionRef { get; private set; }
        public string? Note { get; private set; }
        public string RecordedBy { get; private set; } = string.Empty;
        public DateTime PaidAtUtc { get; private set; }
        public string? VerifiedBy { get; private set; }
        public DateTime? VerifiedAtUtc { get; private set; }

        private Payment() { }

        public Payment(
            Guid bookingId,
            decimal amount,
            PaymentMethod method,
            PaymentType type,
            string? recordedBy,
            string? note = null,
            string? transactionRef = null,
            PaymentStatus status = PaymentStatus.Verified,
            DateTime? paidAtUtc = null)
        {
            if (bookingId == Guid.Empty)
                throw new DomainException("Mã đặt phòng không hợp lệ.");

            if (!Enum.IsDefined(type))
                throw new DomainException("Loại thanh toán không hợp lệ.");

            if (!Enum.IsDefined(method))
                throw new DomainException("Phương thức thanh toán không hợp lệ.");

            if (!Enum.IsDefined(status))
                throw new DomainException("Trạng thái thanh toán không hợp lệ.");

            if (amount <= 0)
                throw new DomainException("Số tiền thanh toán phải lớn hơn 0.");

            if (string.IsNullOrWhiteSpace(recordedBy))
                throw new DomainException("Người ghi nhận thanh toán không được để trống.");

            DateTime effectivePaidAtUtc = paidAtUtc.HasValue
                ? DateTime.SpecifyKind(paidAtUtc.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;

            BookingId = bookingId;
            Amount = amount;
            Method = method;
            Type = type;
            Status = status;
            Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
            RecordedBy = recordedBy.Trim();
            PaidAtUtc = effectivePaidAtUtc;
            TransactionRef = string.IsNullOrWhiteSpace(transactionRef) ? null : transactionRef.Trim();

            if (status == PaymentStatus.Verified)
            {
                VerifiedBy = RecordedBy;
                VerifiedAtUtc = effectivePaidAtUtc;
            }
        }

        public void Verify(string verifiedBy, DateTime? utcNow = null)
        {
            if (Status != PaymentStatus.PendingVerification)
                throw new DomainException("Chỉ có thể xác minh giao dịch thanh toán đang ở trạng thái chờ đối soát.");
            if (string.IsNullOrWhiteSpace(verifiedBy))
                throw new DomainException("Người xác minh giao dịch không được để trống.");

            Status = PaymentStatus.Verified;
            VerifiedBy = verifiedBy.Trim();
            VerifiedAtUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;
            MarkAsUpdated();
        }

        public void Reject(string rejectedBy, string? reason = null, DateTime? utcNow = null)
        {
            if (Status != PaymentStatus.PendingVerification)
                throw new DomainException("Chỉ có thể từ chối giao dịch thanh toán đang ở trạng thái chờ đối soát.");
            if (string.IsNullOrWhiteSpace(rejectedBy))
                throw new DomainException("Người từ chối giao dịch không được để trống.");

            Status = PaymentStatus.Rejected;
            VerifiedBy = rejectedBy.Trim();
            VerifiedAtUtc = utcNow.HasValue
                ? DateTime.SpecifyKind(utcNow.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;

            if (!string.IsNullOrWhiteSpace(reason))
            {
                string trimmedReason = reason.Trim();
                string combined = string.IsNullOrWhiteSpace(Note)
                    ? $"Từ chối: {trimmedReason}"
                    : $"{Note} | Từ chối: {trimmedReason}";
                Note = combined.Length <= 500 ? combined : combined[..500];
            }

            MarkAsUpdated();
        }
    }
}
