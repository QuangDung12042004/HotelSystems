using Hotel.Domain.Common;
using Hotel.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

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

            if (!AllowedRoles.Contains(role.Trim()))
                throw new DomainException("Vai trò (Role) không hợp lệ. Chỉ chấp nhận: Manager, Receptionist, Cashier.");

            UserName = userName.Trim().ToLowerInvariant();
            PasswordHash = passwordHash;
            FullName = fullName.Trim();
            Role = role.Trim();
            IsActive = true;
        }
        public void Deactivate()
        {
            IsActive = false;
        }
    }
}
