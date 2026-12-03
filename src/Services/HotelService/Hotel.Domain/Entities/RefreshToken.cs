using Hotel.Domain.Common;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class RefreshToken : BaseEntity
    {
        public Guid UserId { get; private set; }
        public string TokenHash { get; private set; } = string.Empty;
        public DateTime ExpiresAtUtc { get; private set; }
        public DateTime? RevokedAtUtc { get; private set; }
        public string? ReplacedByTokenHash { get; private set; }
        public AppUser? User { get; private set; }

        public bool IsActive => !IsDeleted && RevokedAtUtc is null && DateTime.UtcNow < ExpiresAtUtc;

        private RefreshToken() { }

        public RefreshToken(Guid userId, string tokenHash, DateTime expiresAtUtc)
        {
            if (userId == Guid.Empty)
                throw new DomainException("Mã người dùng không hợp lệ.");
            if (string.IsNullOrWhiteSpace(tokenHash))
                throw new DomainException("TokenHash không được để trống.");
            if (expiresAtUtc <= DateTime.UtcNow)
                throw new DomainException("Thời hạn RefreshToken phải lớn hơn thời điểm hiện tại.");

            UserId = userId;
            TokenHash = tokenHash.Trim();
            ExpiresAtUtc = expiresAtUtc;
        }

        public void Revoke(string? replacedByTokenHash = null)
        {
            if (RevokedAtUtc.HasValue) return;
            RevokedAtUtc = DateTime.UtcNow;
            if (!string.IsNullOrWhiteSpace(replacedByTokenHash))
            {
                ReplacedByTokenHash = replacedByTokenHash.Trim();
            }
            MarkAsUpdated();
        }
    }
}
