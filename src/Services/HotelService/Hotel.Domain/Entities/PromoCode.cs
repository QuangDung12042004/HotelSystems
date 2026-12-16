using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class PromoCode : BaseEntity
    {
        public string Code { get; private set; } = string.Empty;
        public string Description { get; private set; } = string.Empty;
        public DiscountType DiscountType { get; private set; }
        public decimal DiscountValue { get; private set; }
        public decimal? MaxDiscountAmount { get; private set; }
        public decimal MinOrderAmount { get; private set; }
        public DateTime ValidFromUtc { get; private set; }
        public DateTime ValidToUtc { get; private set; }
        public int MaxUses { get; private set; }
        public int CurrentUses { get; private set; }
        public bool IsActive { get; private set; } = true;
        public byte[] RowVersion { get; private set; } = Array.Empty<byte>();

        private PromoCode() { }

        public PromoCode(
            string code,
            string description,
            DiscountType discountType,
            decimal discountValue,
            decimal? maxDiscountAmount,
            decimal minOrderAmount,
            DateTime validFromUtc,
            DateTime validToUtc,
            int maxUses = 0)
        {
            if (string.IsNullOrWhiteSpace(code))
                throw new DomainException("Mã giảm giá không được để trống.");

            string normalizedCode = code.Trim().ToUpperInvariant();
            if (normalizedCode.Length > 32)
                throw new DomainException("Mã giảm giá tối đa 32 ký tự.");

            if (string.IsNullOrWhiteSpace(description))
                throw new DomainException("Mô tả mã giảm giá không được để trống.");

            if (discountValue <= 0m)
                throw new DomainException("Giá trị giảm giá phải lớn hơn 0.");

            if (discountType == DiscountType.Percent && discountValue > 100m)
                throw new DomainException("Mức giảm theo phần trăm không được vượt quá 100%.");

            if (maxDiscountAmount.HasValue && maxDiscountAmount.Value <= 0m)
                throw new DomainException("Mức giảm tối đa phải lớn hơn 0.");

            if (minOrderAmount < 0m)
                throw new DomainException("Giá trị đơn tối thiểu không được âm.");

            DateTime fromUtc = DateTime.SpecifyKind(validFromUtc, DateTimeKind.Utc);
            DateTime toUtc = DateTime.SpecifyKind(validToUtc, DateTimeKind.Utc);
            if (toUtc <= fromUtc)
                throw new DomainException("Thời điểm kết thúc hiệu lực phải sau thời điểm bắt đầu.");

            if (maxUses < 0)
                throw new DomainException("Số lượt sử dụng tối đa không được âm (0 = không giới hạn).");

            Code = normalizedCode;
            Description = description.Trim().Length <= 250 ? description.Trim() : description.Trim()[..250];
            DiscountType = discountType;
            DiscountValue = discountValue;
            MaxDiscountAmount = discountType == DiscountType.Percent ? maxDiscountAmount : null;
            MinOrderAmount = minOrderAmount;
            ValidFromUtc = fromUtc;
            ValidToUtc = toUtc;
            MaxUses = maxUses;
            CurrentUses = 0;
            IsActive = true;
        }

        public void ValidateEligibility(decimal orderAmount, DateTime nowUtc)
        {
            DateTime utc = DateTime.SpecifyKind(nowUtc, DateTimeKind.Utc);
            if (!IsActive)
                throw new DomainException($"Mã giảm giá '{Code}' hiện đang tạm khóa.");

            if (utc < ValidFromUtc)
                throw new DomainException($"Mã giảm giá '{Code}' chưa đến thời gian áp dụng.");

            if (utc > ValidToUtc)
                throw new DomainException($"Mã giảm giá '{Code}' đã hết hạn sử dụng.");

            if (MaxUses > 0 && CurrentUses >= MaxUses)
                throw new DomainException($"Mã giảm giá '{Code}' đã hết lượt sử dụng ({MaxUses} lượt).");

            if (orderAmount < MinOrderAmount)
                throw new DomainException($"Đơn hàng cần tối thiểu {MinOrderAmount:N0}đ để áp dụng mã '{Code}'.");
        }

        public decimal CalculateDiscount(decimal orderAmount, DateTime nowUtc)
        {
            ValidateEligibility(orderAmount, nowUtc);
            if (orderAmount <= 0m) return 0m;

            decimal discount = DiscountType switch
            {
                DiscountType.Percent => Math.Round(orderAmount * (DiscountValue / 100m), 0, MidpointRounding.AwayFromZero),
                DiscountType.FixedAmount => DiscountValue,
                _ => 0m
            };

            if (DiscountType == DiscountType.Percent && MaxDiscountAmount.HasValue && discount > MaxDiscountAmount.Value)
            {
                discount = MaxDiscountAmount.Value;
            }

            return Math.Min(discount, orderAmount);
        }

        public decimal Redeem(decimal orderAmount, DateTime nowUtc)
        {
            decimal discount = CalculateDiscount(orderAmount, nowUtc);
            CurrentUses++;
            MarkAsUpdated();
            return discount;
        }

        public void ReleaseRedemption()
        {
            if (CurrentUses <= 0) return;
            CurrentUses--;
            MarkAsUpdated();
        }

        public void ToggleActive(bool isActive)
        {
            IsActive = isActive;
            MarkAsUpdated();
        }
    }
}
