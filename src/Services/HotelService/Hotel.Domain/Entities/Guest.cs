using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class Guest : BaseEntity
    {
        public string FullName { get; private set; } = string.Empty;
        public string Phone { get; private set; } = string.Empty;
        public string? Email { get; private set; }
        public IdentityType? IdentityType { get; private set; }
        public string? IdentityNumber { get; private set; }
        public string Nationality { get; private set; } = "VN";
        public DateTime? DateOfBirth { get; private set; }
        public bool IsVip { get; private set; }
        public string? Notes { get; private set; }
        public string? PasswordHash { get; private set; }
        public bool HasAccount => !string.IsNullOrWhiteSpace(PasswordHash);

        private readonly List<Booking> _bookings = new();
        public IReadOnlyCollection<Booking> Bookings => _bookings.AsReadOnly();

        private Guest() { }

        public Guest(
            string fullName,
            string phone,
            string? email = null,
            IdentityType? identityType = null,
            string? identityNumber = null,
            string? nationality = "VN",
            DateTime? dateOfBirth = null,
            bool isVip = false,
            string? notes = null)
        {
            if (string.IsNullOrWhiteSpace(fullName))
                throw new DomainException("Họ tên khách hàng không được để trống.");

            string normalizedPhone = NormalizePhone(phone);
            if (string.IsNullOrWhiteSpace(normalizedPhone))
                throw new DomainException("Số điện thoại khách hàng không được để trống.");

            FullName = fullName.Trim();
            Phone = normalizedPhone;
            Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
            IdentityType = identityType;
            IdentityNumber = string.IsNullOrWhiteSpace(identityNumber)
                ? null
                : identityNumber.Trim().ToUpperInvariant();
            Nationality = string.IsNullOrWhiteSpace(nationality)
                ? "VN"
                : nationality.Trim().ToUpperInvariant();
            DateOfBirth = dateOfBirth?.Date;
            IsVip = isVip;
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        }

        public static string NormalizePhone(string? phone)
        {
            if (string.IsNullOrWhiteSpace(phone)) return string.Empty;
            string trimmed = phone.Trim();
            string digits = new(trimmed.Where(char.IsDigit).ToArray());
            if (digits.StartsWith("84") && digits.Length >= 10)
            {
                return "0" + digits[2..];
            }
            return digits.Length > 0 ? digits : trimmed;
        }

        public void SyncContactFromBooking(string fullName, string? email)
        {
            bool changed = false;
            if (!string.IsNullOrWhiteSpace(fullName) && FullName != fullName.Trim())
            {
                FullName = fullName.Trim();
                changed = true;
            }

            if (!string.IsNullOrWhiteSpace(email))
            {
                string normalizedEmail = email.Trim().ToLowerInvariant();
                if (Email != normalizedEmail)
                {
                    Email = normalizedEmail;
                    changed = true;
                }
            }

            if (changed)
            {
                MarkAsUpdated();
            }
        }

        public void UpdateProfile(
            string fullName,
            string phone,
            string? email,
            IdentityType? identityType,
            string? identityNumber,
            string? nationality,
            DateTime? dateOfBirth,
            bool isVip,
            string? notes)
        {
            if (string.IsNullOrWhiteSpace(fullName))
                throw new DomainException("Họ tên khách hàng không được để trống.");

            string normalizedPhone = NormalizePhone(phone);
            if (string.IsNullOrWhiteSpace(normalizedPhone))
                throw new DomainException("Số điện thoại khách hàng không được để trống.");

            FullName = fullName.Trim();
            Phone = normalizedPhone;
            Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
            IdentityType = identityType;
            IdentityNumber = string.IsNullOrWhiteSpace(identityNumber)
                ? null
                : identityNumber.Trim().ToUpperInvariant();
            Nationality = string.IsNullOrWhiteSpace(nationality)
                ? "VN"
                : nationality.Trim().ToUpperInvariant();
            DateOfBirth = dateOfBirth?.Date;
            IsVip = isVip;
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
            MarkAsUpdated();
        }

        public void UpdateIdentity(
            IdentityType identityType,
            string identityNumber,
            string? nationality = null,
            DateTime? dateOfBirth = null)
        {
            if (!Enum.IsDefined(typeof(IdentityType), identityType))
                throw new DomainException("Loại giấy tờ tùy thân không hợp lệ.");
            if (string.IsNullOrWhiteSpace(identityNumber))
                throw new DomainException("Số CCCD/Hộ chiếu không được để trống.");

            IdentityType = identityType;
            IdentityNumber = identityNumber.Trim().ToUpperInvariant();
            if (!string.IsNullOrWhiteSpace(nationality))
                Nationality = nationality.Trim().ToUpperInvariant();
            if (dateOfBirth.HasValue)
                DateOfBirth = dateOfBirth.Value.Date;
            MarkAsUpdated();
        }

        public void SetPassword(string passwordHash)
        {
            if (string.IsNullOrWhiteSpace(passwordHash))
                throw new DomainException("Mật khẩu băm không được để trống.");

            PasswordHash = passwordHash;
            MarkAsUpdated();
        }
    }
}
