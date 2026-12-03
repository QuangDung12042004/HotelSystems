using Hotel.Domain.Common;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class AppUser : BaseEntity
    {
        public string UserName { get; private set; } = string.Empty;
        public string PasswordHash { get; private set; } = string.Empty;
        public string FullName { get; private set; } = string.Empty;
        public string Role { get; private set; } = string.Empty;
        public bool IsActive { get; private set; } = true;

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

        public void ChangePassword(string newPasswordHash)
        {
            if (string.IsNullOrWhiteSpace(newPasswordHash))
                throw new DomainException("Mật khẩu băm mới không được để trống.");
            PasswordHash = newPasswordHash;
            MarkAsUpdated();
        }

        public void UpdateRole(string newRole)
        {
            if (string.IsNullOrWhiteSpace(newRole))
                throw new DomainException("Vai trò (Role) không được để trống.");

            var matchedRole = AllowedRoles.FirstOrDefault(r => string.Equals(r, newRole.Trim(), StringComparison.OrdinalIgnoreCase));
            if (matchedRole is null)
                throw new DomainException("Vai trò (Role) không hợp lệ. Chỉ chấp nhận: Admin, Manager, Receptionist, Cashier.");

            if (Role == matchedRole) return;
            Role = matchedRole;
            MarkAsUpdated();
        }
    }
}
