using Hotel.Domain.Common;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class AppUser : BaseEntity
    {
        public string UserName { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public bool IsActive { get; set; } = true;
        private static readonly HashSet<string> AllowedRoles = new(StringComparer.OrdinalIgnoreCase)
        {
            "Admin",
            "Manager",
            "Receptionist",
            "Cashier"
        };
        private AppUser() { }
        public AppUser(string userName, string passwordHash, string fullName, string role)
        {
            if (string.IsNullOrWhiteSpace(userName))
                throw new DomainException("Tên đăng nhập không được để trống.");

            if (string.IsNullOrWhiteSpace(passwordHash))
                throw new DomainException("Mật khẩu băm không được để trống.");

            if (string.IsNullOrWhiteSpace(fullName))
                throw new DomainException("Họ tên nhân viên không được để trống.");

            var matchedRole = AllowedRoles.FirstOrDefault(r => string.Equals(r, role.Trim(), StringComparison.OrdinalIgnoreCase));
            if (matchedRole is null)
                throw new DomainException("Vai trò (Role) không hợp lệ. Chỉ chấp nhận: Admin, Manager, Receptionist, Cashier.");

            UserName = userName.Trim().ToLowerInvariant();
            PasswordHash = passwordHash;
            FullName = fullName.Trim();
            Role = matchedRole;
            IsActive = true;
        }
        public void Deactivate()
        {
            IsActive = false;
            MarkAsUpdated();
        }
        public void Activate()
        {
            IsActive = true;
            MarkAsUpdated();
        }
    }
}
