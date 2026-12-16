using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace FoodOrder.API.Messaging;

public record PosRefundHttpResult(bool Succeeded, bool RejectedByDomain, string? ErrorMessage);

public interface IHotelChargeFallbackClient
{
    Task<bool> TrySyncRoomChargeAsync(
        PosOrderChargedEvent chargeEvent,
        string? authorizationHeader,
        CancellationToken cancellationToken = default);

    Task<PosRefundHttpResult> TrySyncRoomChargeRefundAsync(
        PosOrderCancelledEvent cancelEvent,
        string? authorizationHeader,
        CancellationToken cancellationToken = default);
}

public class HotelChargeFallbackClient : IHotelChargeFallbackClient
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly ILogger<HotelChargeFallbackClient> _logger;

    public HotelChargeFallbackClient(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<HotelChargeFallbackClient> logger)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<bool> TrySyncRoomChargeAsync(
        PosOrderChargedEvent chargeEvent,
        string? authorizationHeader,
        CancellationToken cancellationToken = default)
    {
        string baseUrl = (_configuration["HotelService:BaseUrl"] ?? "http://localhost:5100").TrimEnd('/');
        string endpoint = $"{baseUrl}/api/bookings/{chargeEvent.BookingId}/pos-charge";

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint)
            {
                Content = JsonContent.Create(new
                {
                    eventId = chargeEvent.EventId,
                    orderId = chargeEvent.OrderId,
                    orderCode = chargeEvent.OrderCode,
                    roomNumber = chargeEvent.RoomNumber,
                    totalAmount = chargeEvent.TotalAmount,
                    occurredAtUtc = chargeEvent.OccurredAtUtc
                })
            };

            if (!string.IsNullOrWhiteSpace(authorizationHeader) &&
                AuthenticationHeaderValue.TryParse(authorizationHeader, out var authHeader))
            {
                request.Headers.Authorization = authHeader;
            }

            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(5));

            using var response = await _httpClient.SendAsync(request, cts.Token);
            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation(
                    "Đã đồng bộ đơn POS {OrderCode} sang HotelService qua HTTP Fallback thành công.",
                    chargeEvent.OrderCode);
                return true;
            }

            string body = await response.Content.ReadAsStringAsync(cts.Token);
            _logger.LogWarning(
                "HTTP Fallback đồng bộ đơn POS {OrderCode} trả về {StatusCode}: {Body}",
                chargeEvent.OrderCode, (int)response.StatusCode, body);
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "HTTP Fallback đồng bộ đơn POS {OrderCode} sang HotelService thất bại.",
                chargeEvent.OrderCode);
            return false;
        }
    }

    public async Task<PosRefundHttpResult> TrySyncRoomChargeRefundAsync(
        PosOrderCancelledEvent cancelEvent,
        string? authorizationHeader,
        CancellationToken cancellationToken = default)
    {
        string baseUrl = (_configuration["HotelService:BaseUrl"] ?? "http://localhost:5100").TrimEnd('/');
        string endpoint = $"{baseUrl}/api/bookings/{cancelEvent.BookingId}/pos-refund";

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint)
            {
                Content = JsonContent.Create(new
                {
                    eventId = cancelEvent.EventId,
                    orderId = cancelEvent.OrderId,
                    orderCode = cancelEvent.OrderCode,
                    roomNumber = cancelEvent.RoomNumber,
                    refundAmount = cancelEvent.RefundAmount,
                    reason = cancelEvent.Reason,
                    occurredAtUtc = cancelEvent.OccurredAtUtc
                })
            };

            if (!string.IsNullOrWhiteSpace(authorizationHeader) &&
                AuthenticationHeaderValue.TryParse(authorizationHeader, out var authHeader))
            {
                request.Headers.Authorization = authHeader;
            }

            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(5));

            using var response = await _httpClient.SendAsync(request, cts.Token);
            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation(
                    "Đã hoàn tiền hủy đơn POS {OrderCode} sang HotelService qua HTTP thành công.",
                    cancelEvent.OrderCode);
                return new PosRefundHttpResult(true, false, null);
            }

            string body = await response.Content.ReadAsStringAsync(cts.Token);
            string? parsedMessage = TryExtractErrorMessage(body);

            if (response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Conflict or HttpStatusCode.UnprocessableEntity)
            {
                _logger.LogWarning(
                    "HotelService từ chối hoàn hủy đơn POS {OrderCode} ({StatusCode}): {Body}",
                    cancelEvent.OrderCode, (int)response.StatusCode, body);
                return new PosRefundHttpResult(false, true, parsedMessage ?? body);
            }

            _logger.LogWarning(
                "HTTP hoàn hủy đơn POS {OrderCode} trả về {StatusCode}: {Body}",
                cancelEvent.OrderCode, (int)response.StatusCode, body);
            return new PosRefundHttpResult(false, false, parsedMessage);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "HTTP hoàn hủy đơn POS {OrderCode} sang HotelService thất bại.",
                cancelEvent.OrderCode);
            return new PosRefundHttpResult(false, false, null);
        }
    }

    private static string? TryExtractErrorMessage(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("message", out var msg) && msg.ValueKind == JsonValueKind.String)
            {
                return msg.GetString();
            }
        }
        catch
        {
            // Ignore parse errors
        }
        return null;
    }
}
