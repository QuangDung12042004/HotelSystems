using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IPromoCodeRepository : IGenericRepository<PromoCode>
    {
        Task<PromoCode?> GetByCodeAsync(string code, CancellationToken cancellationToken = default);
        Task<bool> IsCodeExistsAsync(string code, CancellationToken cancellationToken = default);
    }
}
