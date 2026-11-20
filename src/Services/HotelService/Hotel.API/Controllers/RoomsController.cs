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
        CancellationToken cancellationToken)
    {
        var query = new GetRoomRackQuery(floor, status);
        var rooms = await _sender.Send(query, cancellationToken);
        var publicRooms = rooms.Select(r => new
        {
            r.RoomId,
            r.RoomNumber,
            r.Floor,
            r.BasePricePerNight,
            r.RoomStatus,
            r.RoomStatusName,
            r.RoomTypeId,
            r.RoomTypeName,
            r.RoomTypeCode,
            r.MaxOccupancy
        });
        return Ok(publicRooms);
    }

    // 1. Lấy sơ đồ phòng (Luồng Query -> chạy vào Dapper + Stored Procedure sp_GetRoomRack)
    [Authorize(Roles ="Admin, Manager")]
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
    [Authorize(Roles = "Admin, Manager")]
    [HttpPost("types")]
    public async Task<IActionResult> CreateRoomType(
        [FromBody] CreateRoomTypeCommand command,
        CancellationToken cancellationToken)
    {
        Guid roomTypeId = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { id = roomTypeId });
    }

    // 3. Tạo Phòng vật lý mới
    [Authorize(Roles = "Admin, Manager")]
    [HttpPost]
    public async Task<IActionResult> CreateRoom(
        [FromBody] CreateRoomCommand command,
        CancellationToken cancellationToken)
    {
        Guid roomId = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { id = roomId });
    }

    // 4. Xác nhận đã dọn phòng xong (Dirty -> Available)
    [HttpPut("{id:guid}/clean")]
    public async Task<IActionResult> MarkCleaned(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new MarkRoomCleanedCommand(id), cancellationToken);
        return NoContent();
    }
}