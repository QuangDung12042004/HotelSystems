using FoodOrder.API.DTOs;
using FoodOrder.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace FoodOrder.API.Controllers;

[ApiController]
[Route("api/pos")]
[Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
public class PosController : ControllerBase
{
    private readonly IPosMenuService _menuService;
    private readonly IPosOrderService _orderService;

    public PosController(IPosMenuService menuService, IPosOrderService orderService)
    {
        _menuService = menuService;
        _orderService = orderService;
    }

    // ── Thực đơn (Menu) ─────────────────────────────────────────────────────

    [AllowAnonymous]
    [HttpGet("menu/public")]
    public async Task<IActionResult> GetPublicMenu(CancellationToken ct) =>
        Ok(await _menuService.GetPublicMenuAsync(ct));

    [HttpGet("menu")]
    public async Task<IActionResult> GetMenu(CancellationToken ct) =>
        Ok(await _menuService.GetAvailableMenuAsync(ct));

    [Authorize(Roles = "Admin,Manager")]
    [HttpGet("menu/all")]
    public async Task<IActionResult> GetAllMenu(CancellationToken ct) =>
        Ok(await _menuService.GetAllMenuAsync(ct));

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("menu")]
    public async Task<IActionResult> CreateMenuItem([FromBody] CreateMenuItemRequest req, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await _menuService.CreateMenuItemAsync(req, ct));

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("menu/{id:guid}")]
    public async Task<IActionResult> UpdateMenuItem(Guid id, [FromBody] UpdateMenuItemRequest req, CancellationToken ct) =>
        Ok(await _menuService.UpdateMenuItemAsync(id, req, ct));

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("menu/{id:guid}/availability")]
    public async Task<IActionResult> ToggleMenuAvailability(
        Guid id, [FromBody] ToggleMenuAvailabilityRequest req, CancellationToken ct)
    {
        await _menuService.ToggleAvailabilityAsync(id, req.IsAvailable, ct);
        return NoContent();
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpDelete("menu/{id:guid}")]
    public async Task<IActionResult> DeleteMenuItem(Guid id, CancellationToken ct)
    {
        await _menuService.DeleteMenuItemAsync(id, ct);
        return NoContent();
    }

    // ── Đơn hàng & Thống kê (Orders & Summary) ──────────────────────────────

    [HttpGet("orders")]
    public async Task<IActionResult> GetRecentOrders([FromQuery] PosOrderFilterRequest filter, CancellationToken ct) =>
        Ok(await _orderService.GetRecentOrdersAsync(filter, ct));

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken ct) =>
        Ok(await _orderService.GetSummaryAsync(from, to, ct));

    [HttpPost("orders")]
    public async Task<IActionResult> CreateOrder([FromBody] CreatePosOrderRequest request, CancellationToken ct)
    {
        var result = await _orderService.CreateOrderAsync(request, ResolveStaffUsername(), ResolveAuthHeader(), ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpPut("orders/{id:guid}/status")]
    public async Task<IActionResult> UpdateOrderStatus(
        Guid id, [FromBody] UpdatePosOrderStatusRequest request, CancellationToken ct) =>
        Ok(await _orderService.UpdateOrderStatusAsync(id, request.Status, ct));

    [HttpPut("orders/{id:guid}/cancel")]
    public async Task<IActionResult> CancelOrder(
        Guid id, [FromBody] CancelPosOrderRequest? request, CancellationToken ct) =>
        Ok(await _orderService.CancelOrderAsync(id, request?.Reason, ct, ResolveAuthHeader()));

    [HttpPost("orders/{id:guid}/retry-sync")]
    public async Task<IActionResult> RetrySyncOrder(Guid id, CancellationToken ct)
    {
        var result = await _orderService.RetrySyncOrderAsync(id, ResolveAuthHeader(), ct);
        return result.Succeeded
            ? Ok(new { result.OrderCode, result.SyncStatus, result.SyncChannel, message = result.Message })
            : StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = result.Message });
    }

    [HttpPost("orders/retry-failed")]
    public async Task<IActionResult> RetryAllFailedOrders(CancellationToken ct) =>
        Ok(await _orderService.RetryAllFailedOrdersAsync(ResolveAuthHeader(), ct));

    private string ResolveStaffUsername() =>
        User.Identity?.Name
        ?? User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("unique_name")
        ?? "unknown";

    private string? ResolveAuthHeader() =>
        Request?.Headers.Authorization.ToString();
}
