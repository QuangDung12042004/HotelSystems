using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System;
using System.Collections.Generic;
using System.IdentityModel.Tokens.Jwt;
using System.Linq;
using System.Security.Claims;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Infrastructure.Authentication
{
    public class JwtTokenGenerator : IJwtTokenGenerator
    {
        private readonly IConfiguration _configuration;
        public JwtTokenGenerator(IConfiguration configuration)
        {
            _configuration = configuration;
        }
        public string GenerateToken(AppUser user)
        {
            string secretkey = _configuration["JwtSettings:SecretKey"]
            ?? throw new InvalidOperationException("Chua cau hinh cho jwtsetting:secretkey");

            string issuer = _configuration["JwtSettings:Issuer"] ?? "ASA_PMS_Hotel";
            string audience = _configuration["JwtSettings:Audience"] ?? "ASA_PMS_Clients";
            int expiryMinutes = int.Parse(_configuration["JwtSettings:ExpirationMinutes"] ?? "120");

            // ma hoa byte 
            var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretkey));
            //tao va ky token
            var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);
            //tao thong tin uẻ
            var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.UniqueName, user.UserName),
            new(ClaimTypes.Name, user.UserName),
            new("fullName", user.FullName),
            new(ClaimTypes.Role, user.Role),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };
            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = DateTime.UtcNow.AddMinutes(expiryMinutes),
                Issuer = issuer,
                Audience = audience,
                SigningCredentials = credentials
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);
            return tokenHandler.WriteToken(token);
        }
    }
}
