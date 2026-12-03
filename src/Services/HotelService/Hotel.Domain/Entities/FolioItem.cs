using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class FolioItem : BaseEntity
    {
        public Guid BookingId { get; private set; }
        public FolioItemType Type { get; private set; }
        public string Description { get; private set; } = string.Empty;
        public decimal Amount { get; private set; }
        public string? ReferenceCode { get; private set; } // Lưu mã đơn POS hoặc mã ưu đãi để truy vết
        public string CreatedBy { get; private set; } = string.Empty;

        private FolioItem() { }

        public FolioItem(
            Guid bookingId,
            FolioItemType type,
            string description,
            decimal amount,
            string? referenceCode = null,
            string? createdBy = null)
        {
            if (bookingId == Guid.Empty)
                throw new DomainException("Mã đặt phòng (BookingId) không hợp lệ.");
            if (!Enum.IsDefined(type))
                throw new DomainException("Loại khoản mục Folio không hợp lệ.");
            if (string.IsNullOrWhiteSpace(description))
                throw new DomainException("Mô tả khoản mục Folio không được để trống.");

            ValidateAmount(type, amount);

            BookingId = bookingId;
            Type = type;
            Description = description.Trim();
            Amount = amount;
            ReferenceCode = string.IsNullOrWhiteSpace(referenceCode) ? null : referenceCode.Trim();
            CreatedBy = string.IsNullOrWhiteSpace(createdBy) ? "System" : createdBy.Trim();
        }

        private static void ValidateAmount(FolioItemType type, decimal amount)
        {
            switch (type)
            {
                case FolioItemType.Discount:
                    if (amount >= 0)
                        throw new DomainException("Số tiền phải nhỏ hơn 0 cho loại giảm giá (Discount).");
                    break;
                case FolioItemType.Adjustment:
                    if (amount == 0)
                        throw new DomainException("Số tiền phải khác 0 cho loại điều chỉnh (Adjustment).");
                    break;
                case FolioItemType.RoomCharge:
                    if (amount < 0)
                        throw new DomainException("Số tiền phòng không được nhỏ hơn 0.");
                    break;
                case FolioItemType.PosCharge:
                case FolioItemType.Minibar:
                case FolioItemType.EarlyCheckIn:
                case FolioItemType.LateCheckOut:
                case FolioItemType.Tax:
                    if (amount <= 0)
                        throw new DomainException("Số tiền phụ phí phải lớn hơn 0.");
                    break;
                default:
                    throw new DomainException("Loại khoản mục Folio không hợp lệ.");
            }
        }
    }
}
