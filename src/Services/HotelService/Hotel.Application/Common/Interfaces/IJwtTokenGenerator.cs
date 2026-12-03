using Hotel.Domain.Entities;

namespace Hotel.Application.Common.Interfaces
{
    public interface IJwtTokenGenerator
    {
        string GenerateToken(AppUser user);
        string GenerateGuestToken(Guest guest);
        string GenerateRefreshToken();
        string HashRefreshToken(string rawToken);
    }
}
