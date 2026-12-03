using Hotel.Domain.Entities;

namespace Hotel.Application.Common.Interfaces;

public interface IBookingNotificationService
{
    ValueTask QueueBookingConfirmationAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        string roomTypeName,
        CancellationToken cancellationToken = default);

    ValueTask QueueBookingCancelledAsync(
        string toEmail,
        Booking booking,
        string reason,
        CancellationToken cancellationToken = default);

    ValueTask QueueCheckOutReceiptAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        CancellationToken cancellationToken = default);

    ValueTask QueuePaymentReceiptAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        Payment payment,
        CancellationToken cancellationToken = default);

    ValueTask QueuePosChargeAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        string orderCode,
        decimal orderAmount,
        CancellationToken cancellationToken = default);

    ValueTask QueueTestEmailAsync(
        string toEmail,
        string triggeredBy,
        CancellationToken cancellationToken = default);
}
