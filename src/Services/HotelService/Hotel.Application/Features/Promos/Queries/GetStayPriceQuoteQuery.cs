using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Promos.Queries;

public record GetStayPriceQuoteQuery(
    Guid RoomId,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    bool IsVip = false,
    string? PromoCode = null) : IRequest<StayPriceQuoteDto>;

internal sealed class GetStayPriceQuoteQueryHandler : IRequestHandler<GetStayPriceQuoteQuery, StayPriceQuoteDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IPricingService? _pricingService;

    public GetStayPriceQuoteQueryHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IPricingService? pricingService = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _pricingService = pricingService;
    }

    public async Task<StayPriceQuoteDto> Handle(GetStayPriceQuoteQuery request, CancellationToken cancellationToken)
    {
        var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy phòng {request.RoomId}.");

        DateTime checkIn = request.CheckInDate.Date;
        DateTime checkOut = request.CheckOutDate.Date;
        if (checkOut <= checkIn)
        {
            throw new DomainException("Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.");
        }

        StayPricingBreakdown pricing;
        if (_pricingService is not null)
        {
            pricing = _pricingService.CalculateStayPricing(room.BasePricePerNight, checkIn, checkOut);
        }
        else
        {
            int nights = Math.Max(1, (checkOut - checkIn).Days);
            decimal baseTotal = nights * room.BasePricePerNight;
            pricing = new StayPricingBreakdown(nights, 0, room.BasePricePerNight, baseTotal, 0m, 0m, baseTotal);
        }

        // Ưu đãi VIP áp dụng trên tiền phòng gốc (BaseRoomTotal), khớp hoàn toàn với Booking.ApplyVipBenefits
        decimal vipDiscount = request.IsVip
            ? Math.Round(pricing.BaseRoomTotal * 0.10m, 0)
            : 0m;
        decimal runningTotal = Math.Max(0m, pricing.RoomSubTotal - vipDiscount);

        string? normalizedPromo = string.IsNullOrWhiteSpace(request.PromoCode)
            ? null
            : request.PromoCode.Trim().ToUpperInvariant();
        decimal promoDiscount = 0m;
        string? promoMessage = null;

        if (!string.IsNullOrWhiteSpace(normalizedPromo))
        {
            var promo = await _unitOfWork.PromoCodes.GetByCodeAsync(normalizedPromo, cancellationToken);
            if (promo is null)
            {
                promoMessage = $"Mã giảm giá '{normalizedPromo}' không tồn tại.";
            }
            else
            {
                try
                {
                    promoDiscount = promo.CalculateDiscount(runningTotal, _clock.UtcNow);
                    promoMessage = $"Đã áp dụng {promo.Code}: {promo.Description}";
                }
                catch (DomainException ex)
                {
                    promoMessage = ex.Message;
                }
            }
        }

        decimal finalTotal = Math.Max(0m, runningTotal - promoDiscount);

        return new StayPriceQuoteDto(
            room.Id,
            room.RoomNumber,
            pricing.TotalNights,
            pricing.WeekendNights,
            pricing.BasePricePerNight,
            pricing.BaseRoomTotal,
            pricing.WeekendSurchargePercent,
            pricing.WeekendSurchargeAmount,
            pricing.RoomSubTotal,
            vipDiscount,
            normalizedPromo,
            promoDiscount,
            promoMessage,
            finalTotal);
    }
}
