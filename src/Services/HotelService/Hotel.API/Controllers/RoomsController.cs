using Hotel.Application.Features.Bookings.Commands;
using Hotel.Application.Features.Rooms.Commands;
using Hotel.Application.Features.Rooms.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/rooms")]
[Authorize]
public class RoomsController : ControllerBase
{
    private readonly ISender _sender;
    public record UpdateRoomRequest(Guid RoomTypeId, int Floor, decimal BasePricePerNight);
    public record UpdateRoomTypeRequest(string Name, int MaxOccupancy, decimal DefaultPricePerNight);
    public record MaintenanceRequest(bool EnableMaintenance);

    public RoomsController(ISender sender)
    {
        _sender = sender;
    }

    // 0. API công khai cho Website Khách hàng xem danh sách phòng (Ẩn thông tin nhạy cảm của khách đang lưu trú)
    [AllowAnonymous]
    [HttpGet("public")]
    public async Task<IActionResult> GetPublicRooms(
        [FromQuery] int? floor,
        [FromQuery] int? status,
        [FromQuery] DateTime? checkIn,
        [FromQuery] DateTime? checkOut,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            new GetPublicRoomsQuery(floor, status, checkIn, checkOut),
            cancellationToken);
        return Ok(result);
    }

    [Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
    [HttpGet("types")]
    public async Task<IActionResult> GetRoomTypes(CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new GetRoomTypesQuery(), cancellationToken);
        return Ok(result);
    }

    // 1. Lấy sơ đồ phòng (Luồng Query -> chạy vào Dapper + Stored Procedure sp_GetRoomRack)
    [Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
    [HttpGet("rack")]
    public async Task<IActionResult> GetRoomRack(
        [FromQuery] int? floor,
        [FromQuery] int? status,
        CancellationToken cancellationToken)
    {
        var query = new GetRoomRackQuery(floor, status);
        var result = await _sender.Send(query, cancellationToken);
        return Ok(result);
    }

    // 2. Tạo Hạng phòng mới (Luồng Command -> chạy vào EF Core + UnitOfWork)
    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("types")]
    public async Task<IActionResult> CreateRoomType(
        [FromBody] CreateRoomTypeCommand command,
        CancellationToken cancellationToken)
    {
        Guid roomTypeId = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { id = roomTypeId });
    }

    // 3. Tạo Phòng vật lý mới
    [Authorize(Roles = "Admin,Manager")]
    [HttpPost]
    public async Task<IActionResult> CreateRoom(
        [FromBody] CreateRoomCommand command,
        CancellationToken cancellationToken)
    {
        Guid roomId = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { id = roomId });
    }

    // 4. Xác nhận đã dọn phòng xong (Dirty -> Available)
    [Authorize(Roles = "Admin,Manager,Receptionist")]
    [HttpPut("{id:guid}/clean")]
    public async Task<IActionResult> MarkCleaned(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new MarkRoomCleanedCommand(id), cancellationToken);
        return NoContent();
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateRoom(Guid id, [FromBody] UpdateRoomRequest req, CancellationToken ct)
    {
        await _sender.Send(new UpdateRoomCommand(id, req.RoomTypeId, req.Floor, req.BasePricePerNight), ct);
        return NoContent();
    }
    [Authorize(Roles = "Admin,Manager")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteRoom(Guid id, CancellationToken ct)
    {
        await _sender.Send(new DeleteRoomCommand(id), ct);
        return NoContent();
    }
    [Authorize(Roles = "Admin,Manager,Receptionist")]
    [HttpPut("{id:guid}/maintenance")]
    public async Task<IActionResult> SetMaintenance(Guid id, [FromBody] MaintenanceRequest req, CancellationToken ct)
    {
        await _sender.Send(new ToggleRoomMaintenanceCommand(id, req.EnableMaintenance), ct);
        return NoContent();
    }
    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("types/{id:guid}")]
    public async Task<IActionResult> UpdateRoomType(Guid id, [FromBody] UpdateRoomTypeRequest req, CancellationToken ct)
    {
        await _sender.Send(new UpdateRoomTypeCommand(id, req.Name, req.MaxOccupancy, req.DefaultPricePerNight), ct);
        return NoContent();
    }
}