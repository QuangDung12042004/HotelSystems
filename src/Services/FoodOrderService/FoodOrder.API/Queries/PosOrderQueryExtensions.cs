using FoodOrder.API.DTOs;
using FoodOrder.API.Entities;

namespace FoodOrder.API.Queries;

public readonly record struct VietnamDateRange(
    DateTime FromDateVn,
    DateTime ToDateVn,
    DateTime FromUtc,
    DateTime ToUtcExclusive)
{
    private const int VietnamUtcOffsetHours = 7;

    public static VietnamDateRange Resolve(DateTime? from, DateTime? to, DateTime? defaultDateVn = null)
    {
        DateTime fallback = defaultDateVn?.Date ?? DateTime.UtcNow.AddHours(VietnamUtcOffsetHours).Date;
        DateTime fromVn = (from ?? to ?? fallback).Date;
        DateTime toVn = (to ?? from ?? fallback).Date;

        if (toVn < fromVn)
        {
            (fromVn, toVn) = (toVn, fromVn);
        }

        DateTime fromUtc = DateTime.SpecifyKind(fromVn.AddHours(-VietnamUtcOffsetHours), DateTimeKind.Utc);
        DateTime toUtcExclusive = DateTime.SpecifyKind(toVn.AddDays(1).AddHours(-VietnamUtcOffsetHours), DateTimeKind.Utc);

        return new VietnamDateRange(fromVn, toVn, fromUtc, toUtcExclusive);
    }
}

public static class PosOrderQueryExtensions
{
    public static IQueryable<PosOrder> ApplyFilter(this IQueryable<PosOrder> query, PosOrderFilterRequest filter)
    {
        return query
            .FilterByStatus(filter.Status)
            .FilterByPaymentMethod(filter.PaymentMethod)
            .FilterByVietnamDateRange(filter.From, filter.To)
            .SearchByKeyword(filter.Search);
    }

    public static IQueryable<PosOrder> FilterByStatus(this IQueryable<PosOrder> query, PosOrderStatus? status) =>
        status.HasValue ? query.Where(o => o.Status == status.Value) : query;

    public static IQueryable<PosOrder> FilterByPaymentMethod(this IQueryable<PosOrder> query, PosPaymentMethod? paymentMethod) =>
        paymentMethod.HasValue ? query.Where(o => o.PaymentMethod == paymentMethod.Value) : query;

    public static IQueryable<PosOrder> FilterByVietnamDateRange(this IQueryable<PosOrder> query, DateTime? from, DateTime? to)
    {
        if (!from.HasValue && !to.HasValue)
        {
            return query;
        }

        var range = VietnamDateRange.Resolve(from, to);
        return query.Where(o => o.CreatedAt >= range.FromUtc && o.CreatedAt < range.ToUtcExclusive);
    }

    public static IQueryable<PosOrder> SearchByKeyword(this IQueryable<PosOrder> query, string? search)
    {
        if (string.IsNullOrWhiteSpace(search))
        {
            return query;
        }

        string kw = search.Trim().ToLowerInvariant();
        return query.Where(o =>
            o.OrderCode.ToLower().Contains(kw) ||
            (o.RoomNumber != null && o.RoomNumber.ToLower().Contains(kw)) ||
            (o.TableNumber != null && o.TableNumber.ToLower().Contains(kw)) ||
            (o.GuestName != null && o.GuestName.ToLower().Contains(kw)) ||
            o.CreatedBy.ToLower().Contains(kw) ||
            (o.Note != null && o.Note.ToLower().Contains(kw)));
    }
}
